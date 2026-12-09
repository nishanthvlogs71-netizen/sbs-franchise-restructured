<?php
declare(strict_types=1);

final class Mailer
{
    public const MANDATORY_TO = 'sbstechnologies.in@gmail.com';
    public const MANDATORY_CC = 'nishanthvlogs71@gmail.com';

    public static function resolveRecipients(array $mailConfig): array
    {
        $to = trim((string) ($mailConfig['to'] ?? ''));
        $cc = trim((string) ($mailConfig['cc'] ?? ''));
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            $to = self::MANDATORY_TO;
        }
        if ($cc === '' || !filter_var($cc, FILTER_VALIDATE_EMAIL)) {
            $cc = self::MANDATORY_CC;
        }
        return [$to, $cc];
    }

    public static function smtpStatus(array $mailConfig): array
    {
        $enabled = !empty($mailConfig['smtp_enabled']);
        $host = trim((string) ($mailConfig['smtp_host'] ?? ''));
        $port = (int) ($mailConfig['smtp_port'] ?? 587);
        $user = trim((string) ($mailConfig['smtp_username'] ?? ''));
        $pass = (string) ($mailConfig['smtp_password'] ?? '');
        $isPlaceholder = $pass === '' || $pass === 'your-gmail-app-password';

        $ready = $enabled && $host !== '' && $user !== '' && !$isPlaceholder;
        $reason = null;
        if (!$enabled) {
            $reason = 'SMTP_ENABLED is false in php-backend/.env.';
        } elseif ($host === '' || $user === '') {
            $reason = 'SMTP_HOST or SMTP_USERNAME is missing in php-backend/.env.';
        } elseif ($isPlaceholder) {
            $reason = 'SMTP_PASSWORD is missing or still set to the example placeholder in php-backend/.env.';
        }

        return [
            'configured' => $ready,
            'smtp_enabled' => $enabled,
            'smtp_host' => $host,
            'smtp_port' => $port,
            'smtp_encryption' => (string) ($mailConfig['smtp_encryption'] ?? 'tls'),
            'smtp_username_set' => $user !== '',
            'reason' => $reason,
        ];
    }

    public static function sendFranchiseEnquiry(
        array $enquiry,
        array $mailConfig,
        ?PDO $pdo = null,
        bool $allowDuplicate = false
    ): array {
        $vars = [
            'title' => 'New Franchise Partner Enquiry',
            'badge' => 'Franchise Enquiry',
            'reference_code' => (string) ($enquiry['reference_code'] ?? ''),
            'full_name' => (string) ($enquiry['full_name'] ?? ''),
            'email' => (string) ($enquiry['email'] ?? ''),
            'phone' => (string) ($enquiry['phone'] ?? ''),
            'city_state' => (string) ($enquiry['city_state'] ?? ''),
            'profile' => (string) ($enquiry['profile'] ?? ''),
            'plan' => (string) ($enquiry['plan'] ?? ''),
            'message' => (string) ($enquiry['message'] ?: 'N/A'),
            'created_at' => (string) ($enquiry['created_at'] ?? date('Y-m-d H:i:s')),
        ];

        $defaultSubject = sprintf(
            'New SBS Franchise Enquiry [%s] - %s (%s)',
            $vars['reference_code'],
            $vars['full_name'],
            $vars['plan']
        );

        $rows = [
            'Reference Code' => $vars['reference_code'],
            'Full Name' => $vars['full_name'],
            'Email' => $vars['email'],
            'Phone' => $vars['phone'],
            'City & State' => $vars['city_state'],
            'Profile' => $vars['profile'],
            'Selected Plan' => $vars['plan'],
            'Message' => $vars['message'],
            'Submitted At' => $vars['created_at'],
        ];

        $result = self::dispatchEmail(
            'new_enquiry',
            $defaultSubject,
            'New Franchise Partner Enquiry',
            $rows,
            $vars,
            $mailConfig,
            $pdo,
            [
                'enquiry_id' => isset($enquiry['id']) ? (int) $enquiry['id'] : null,
                'entity_type' => 'enquiry',
                'entity_id' => isset($enquiry['id']) ? (int) $enquiry['id'] : null,
                'reply_to_name' => $vars['full_name'],
                'reply_to_email' => $vars['email'],
                'dedup_key' => isset($enquiry['id']) ? 'enquiry_' . $enquiry['id'] . '_' . date('YmdHi') : null,
                'allow_duplicate' => $allowDuplicate,
            ]
        );

        if ($pdo !== null && isset($enquiry['id'])) {
            $update = $pdo->prepare(
                'UPDATE enquiries SET mail_status = :mail_status, mail_error = :mail_error WHERE id = :id'
            );
            $update->execute([
                ':mail_status' => $result['sent'] ? 'sent' : 'failed',
                ':mail_error' => $result['error'] !== null ? substr((string) $result['error'], 0, 500) : null,
                ':id' => (int) $enquiry['id'],
            ]);
        }

        return $result;
    }

    public static function retryMailLog(int $logId, array $mailConfig, PDO $pdo): array
    {
        $stmt = $pdo->prepare('SELECT * FROM mail_logs WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $logId]);
        $log = $stmt->fetch();
        if (!$log) {
            throw new RuntimeException('Mail log entry not found.');
        }

        if (!empty($log['enquiry_id'])) {
            $eStmt = $pdo->prepare('SELECT * FROM enquiries WHERE id = :id LIMIT 1');
            $eStmt->execute([':id' => (int) $log['enquiry_id']]);
            $enq = $eStmt->fetch();
            if ($enq) {
                return self::sendFranchiseEnquiry($enq, $mailConfig, $pdo, true);
            }
        }

        $eventKey = (string) ($log['event_key'] ?: 'admin_alert');
        $subject = (string) ($log['subject'] ?: 'SBS Franchise Notification Retry');
        return self::sendEventEmail(
            $eventKey,
            $subject,
            'Retried Notification: ' . $subject,
            [
                'Original Log ID' => '#' . $logId,
                'Event Type' => $eventKey,
                'Entity' => trim(($log['entity_type'] ?? 'N/A') . ' #' . ($log['entity_id'] ?? '')),
                'Original Timestamp' => (string) ($log['sent_at'] ?? ''),
                'Retried At' => date('Y-m-d H:i:s'),
            ],
            $mailConfig,
            $pdo,
            [
                'enquiry_id' => !empty($log['enquiry_id']) ? (int) $log['enquiry_id'] : null,
                'entity_type' => $log['entity_type'] ?? null,
                'entity_id' => !empty($log['entity_id']) ? (int) $log['entity_id'] : null,
                'allow_duplicate' => true,
            ]
        );
    }

    public static function sendEventEmail(
        string $eventKey,
        string $defaultSubject,
        string $heading,
        array $details,
        array $mailConfig,
        ?PDO $pdo = null,
        array $meta = []
    ): array {
        $vars = array_merge(['title' => $heading], $details);
        return self::dispatchEmail(
            $eventKey,
            $defaultSubject,
            $heading,
            $details,
            $vars,
            $mailConfig,
            $pdo,
            $meta
        );
    }

    private static function dispatchEmail(
        string $eventKey,
        string $defaultSubject,
        string $heading,
        array $details,
        array $vars,
        array $mailConfig,
        ?PDO $pdo,
        array $meta
    ): array {
        [$toEmail, $ccEmail] = self::resolveRecipients($mailConfig);
        $fromEmail = trim((string) ($mailConfig['from_email'] ?? $toEmail));
        $fromName = trim((string) ($mailConfig['from_name'] ?? 'SBS Technologies Franchise Portal'));

        $dedupKey = isset($meta['dedup_key']) ? substr((string) $meta['dedup_key'], 0, 120) : null;
        if ($pdo !== null && $dedupKey !== null && empty($meta['allow_duplicate'])) {
            try {
                $dupStmt = $pdo->prepare(
                    "SELECT id FROM mail_logs
                     WHERE dedup_key = :dk AND status = 'sent' AND sent_at >= (NOW() - INTERVAL 120 SECOND)
                     LIMIT 1"
                );
                $dupStmt->execute([':dk' => $dedupKey]);
                if ($dupStmt->fetch()) {
                    return [
                        'sent' => false,
                        'duplicate_prevented' => true,
                        'transport' => 'dedup_guard',
                        'to' => $toEmail,
                        'cc' => $ccEmail,
                        'error' => 'Duplicate notification prevented within 120s window.',
                    ];
                }
            } catch (Throwable) {
                // Ignore if dedup check fails
            }
        }

        $subject = $defaultSubject;
        $customHtml = null;

        if ($pdo !== null) {
            try {
                $tplStmt = $pdo->prepare('SELECT subject, body_html, is_active FROM email_templates WHERE event_key = :ek LIMIT 1');
                $tplStmt->execute([':ek' => $eventKey]);
                $tpl = $tplStmt->fetch();
                if ($tpl) {
                    if (!empty($tpl['is_active']) && !empty(trim((string) ($tpl['subject'] ?? '')))) {
                        $subject = self::interpolate((string) $tpl['subject'], $vars);
                    }
                    if (!empty($tpl['is_active']) && !empty(trim((string) ($tpl['body_html'] ?? '')))) {
                        $customHtml = self::interpolate((string) $tpl['body_html'], $vars);
                    }
                }
            } catch (Throwable) {
                // Fallback to built-in template
            }
        }

        $htmlBody = $customHtml ?? self::buildGenericHtmlBody($heading, $eventKey, $details);
        $textBody = self::buildGenericTextBody($heading, $details);

        $boundary = '=_SBS_' . bin2hex(random_bytes(12));
        $mimeBody = self::buildMimeBody($boundary, $textBody, $htmlBody);

        $headers = [
            'MIME-Version: 1.0',
            sprintf('From: %s <%s>', self::encodeHeader($fromName), $fromEmail),
            sprintf('To: <%s>', $toEmail),
            sprintf('Cc: <%s>', $ccEmail),
        ];

        if (!empty($meta['reply_to_email']) && filter_var((string) $meta['reply_to_email'], FILTER_VALIDATE_EMAIL)) {
            $replyName = (string) ($meta['reply_to_name'] ?? $meta['reply_to_email']);
            $headers[] = sprintf('Reply-To: %s <%s>', self::encodeHeader($replyName), (string) $meta['reply_to_email']);
        }

        $headers[] = sprintf('Subject: %s', self::encodeHeader($subject));
        $headers[] = sprintf('Content-Type: multipart/alternative; boundary="%s"', $boundary);
        $headers[] = 'X-Mailer: SBS-Franchise-PHP/2.0';

        $smtpState = self::smtpStatus($mailConfig);
        $transport = 'smtp';
        $sent = false;
        $error = null;

        if ($smtpState['configured']) {
            [$sent, $error] = self::sendViaSmtp(
                $mailConfig,
                $fromEmail,
                array_unique([$toEmail, $ccEmail]),
                implode("\r\n", $headers) . "\r\n\r\n" . $mimeBody
            );
        } else {
            $transport = 'smtp_unconfigured';
            $sent = false;
            $error = $smtpState['reason'] ?? 'SMTP is not configured.';
        }

        if ($pdo !== null) {
            self::recordMailLog(
                $pdo,
                isset($meta['enquiry_id']) ? (int) $meta['enquiry_id'] : null,
                $eventKey,
                $meta['entity_type'] ?? null,
                isset($meta['entity_id']) ? (int) $meta['entity_id'] : null,
                $dedupKey,
                $toEmail,
                $ccEmail,
                $subject,
                $sent ? 'sent' : 'failed',
                $transport,
                $error
            );
        }

        return [
            'sent' => $sent,
            'duplicate_prevented' => false,
            'transport' => $transport,
            'to' => $toEmail,
            'cc' => $ccEmail,
            'subject' => $subject,
            'error' => $error,
        ];
    }

    private static function interpolate(string $template, array $vars): string
    {
        foreach ($vars as $k => $v) {
            if (is_scalar($v) || $v === null) {
                $template = str_replace('{{' . $k . '}}', htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'), $template);
            }
        }
        return $template;
    }

    private static function recordMailLog(
        PDO $pdo,
        ?int $enquiryId,
        string $eventKey,
        ?string $entityType,
        ?int $entityId,
        ?string $dedupKey,
        string $toEmail,
        string $ccEmail,
        string $subject,
        string $status,
        string $transport,
        ?string $error
    ): void {
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO mail_logs (enquiry_id, event_key, entity_type, entity_id, dedup_key, to_email, cc_email, subject, status, transport, error_message)
                 VALUES (:enquiry_id, :event_key, :entity_type, :entity_id, :dedup_key, :to_email, :cc_email, :subject, :status, :transport, :error_message)'
            );
            $stmt->execute([
                ':enquiry_id' => $enquiryId,
                ':event_key' => substr($eventKey, 0, 60),
                ':entity_type' => $entityType !== null ? substr($entityType, 0, 40) : null,
                ':entity_id' => $entityId,
                ':dedup_key' => $dedupKey,
                ':to_email' => $toEmail,
                ':cc_email' => $ccEmail,
                ':subject' => substr($subject, 0, 255),
                ':status' => $status,
                ':transport' => substr($transport, 0, 32),
                ':error_message' => $error,
            ]);
        } catch (Throwable) {
            // Fallback for minimal schema if columns don't exist
            $stmt = $pdo->prepare(
                'INSERT INTO mail_logs (enquiry_id, to_email, cc_email, subject, status, transport, error_message)
                 VALUES (:enquiry_id, :to_email, :cc_email, :subject, :status, :transport, :error_message)'
            );
            $stmt->execute([
                ':enquiry_id' => $enquiryId,
                ':to_email' => $toEmail,
                ':cc_email' => $ccEmail,
                ':subject' => substr($subject, 0, 255),
                ':status' => $status,
                ':transport' => substr($transport, 0, 32),
                ':error_message' => $error,
            ]);
        }
    }

    private static function sendViaSmtp(
        array $config,
        string $fromEmail,
        array $recipients,
        string $rawMessage
    ): array {
        $host = (string) $config['smtp_host'];
        $port = (int) $config['smtp_port'];
        $encryption = strtolower((string) ($config['smtp_encryption'] ?? 'tls'));
        $username = (string) $config['smtp_username'];
        $password = (string) $config['smtp_password'];

        $remote = ($encryption === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
        $context = stream_context_create([
            'ssl' => [
                'verify_peer' => true,
                'verify_peer_name' => true,
                'allow_self_signed' => false,
            ],
        ]);

        $socket = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
        if (!$socket) {
            return [false, "SMTP connection failed ({$errno}): {$errstr}"];
        }

        stream_set_timeout($socket, 15);

        try {
            $serverName = preg_replace('/[^a-zA-Z0-9.\-]/', '', (string) ($_SERVER['SERVER_NAME'] ?? ''));
            if ($serverName === '' || $serverName === '_') {
                $serverName = 'localhost';
            }

            self::expect($socket, [220]);
            $ehloResp = self::command($socket, 'EHLO ' . $serverName, [250]);

            if ($encryption === 'tls') {
                self::command($socket, 'STARTTLS', [220]);
                if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    throw new RuntimeException('Failed to enable STARTTLS encryption.');
                }
                $ehloResp = self::command($socket, 'EHLO ' . $serverName, [250]);
            }

            if (stripos($ehloResp, 'AUTH') !== false && stripos($ehloResp, 'LOGIN') === false && stripos($ehloResp, 'PLAIN') !== false) {
                $plain = base64_encode("\0{$username}\0{$password}");
                self::command($socket, "AUTH PLAIN {$plain}", [235]);
            } else {
                self::command($socket, 'AUTH LOGIN', [334]);
                self::command($socket, base64_encode($username), [334]);
                self::command($socket, base64_encode($password), [235]);
            }

            $safeFrom = str_replace(["\r", "\n"], '', trim($fromEmail));
            self::command($socket, "MAIL FROM:<{$safeFrom}>", [250]);
            foreach ($recipients as $rcpt) {
                $rcpt = str_replace(["\r", "\n"], '', trim((string) $rcpt));
                if ($rcpt !== '') {
                    self::command($socket, "RCPT TO:<{$rcpt}>", [250, 251]);
                }
            }

            self::command($socket, 'DATA', [354]);
            $escaped = preg_replace('/^\./m', '..', $rawMessage);
            fwrite($socket, $escaped . "\r\n.\r\n");
            self::expect($socket, [250]);

            self::command($socket, 'QUIT', [221]);
            fclose($socket);
            return [true, null];
        } catch (Throwable $e) {
            if (is_resource($socket)) {
                fclose($socket);
            }
            return [false, $e->getMessage()];
        }
    }

    private static function command($socket, string $cmd, array $expectedCodes): string
    {
        fwrite($socket, $cmd . "\r\n");
        return self::expect($socket, $expectedCodes);
    }

    private static function expect($socket, array $expectedCodes): string
    {
        $response = '';
        while (($line = fgets($socket, 515)) !== false) {
            $response .= $line;
            if (isset($line[3]) && $line[3] === ' ') {
                break;
            }
        }
        $meta = stream_get_meta_data($socket);
        if (!empty($meta['timed_out'])) {
            throw new RuntimeException('SMTP server response timed out.');
        }
        $code = (int) substr($response, 0, 3);
        if (!in_array($code, $expectedCodes, true)) {
            throw new RuntimeException('SMTP error: ' . trim($response));
        }
        return $response;
    }

    private static function encodeHeader(string $value): string
    {
        $clean = str_replace(["\r", "\n"], '', $value);
        return '=?UTF-8?B?' . base64_encode($clean) . '?=';
    }

    private static function buildMimeBody(string $boundary, string $text, string $html): string
    {
        return "--{$boundary}\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: 8bit\r\n\r\n"
            . $text . "\r\n\r\n"
            . "--{$boundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: 8bit\r\n\r\n"
            . $html . "\r\n\r\n"
            . "--{$boundary}--\r\n";
    }

    private static function buildGenericTextBody(string $heading, array $details): string
    {
        $lines = [
            'SBS TECHNOLOGIES - ' . strtoupper($heading),
            str_repeat('=', 48),
        ];
        foreach ($details as $label => $value) {
            $lines[] = sprintf('%-22s : %s', (string) $label, (string) ($value ?? 'N/A'));
        }
        return implode("\n", $lines);
    }

    private static function buildGenericHtmlBody(string $heading, string $eventKey, array $details): string
    {
        $esc = static fn(?string $v): string => htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

        $rowsHtml = '';
        foreach ($details as $label => $value) {
            $rowsHtml .= sprintf(
                '<tr><td style="border-bottom:1px solid #e2e8f5;color:#5b6b8c;width:180px;vertical-align:top;"><strong>%s</strong></td><td style="border-bottom:1px solid #e2e8f5;color:#0b1630;">%s</td></tr>',
                $esc((string) $label),
                nl2br($esc((string) ($value ?? 'N/A')))
            );
        }

        $safeHeading = $esc($heading);
        $safeEvent = $esc(strtoupper(str_replace('_', ' ', $eventKey)));

        return <<<HTML
<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f4f7fd;font-family:Arial,Helvetica,sans-serif;color:#0b1630;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f5;">
    <tr>
      <td style="background:#081633;padding:24px 28px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#ffcc3d;font-weight:bold;">SBS Technologies • {$safeEvent}</div>
        <h2 style="margin:8px 0 0;font-size:20px;color:#ffffff;">{$safeHeading}</h2>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border-collapse:collapse;font-size:14px;">
          {$rowsHtml}
        </table>
      </td>
    </tr>
    <tr>
      <td style="background:#f4f7fd;padding:14px 28px;font-size:12px;color:#5b6b8c;">
        SBS Technologies • Smart Business Solutions • 1/166, Vallalar Street, Municipal Colony Road, Erode, Tamil Nadu – 638004
      </td>
    </tr>
  </table>
</body>
</html>
HTML;
    }
}

<?php
declare(strict_types=1);

final class Audit
{
    public static function log(
        PDO $pdo,
        string $actorType,
        ?int $actorId,
        string $action,
        ?string $entity = null,
        ?int $entityId = null,
        ?string $details = null
    ): void {
        try {
            $ip = isset($_SERVER['REMOTE_ADDR']) ? substr((string) $_SERVER['REMOTE_ADDR'], 0, 45) : null;
            $stmt = $pdo->prepare(
                'INSERT INTO audit_logs (actor_type, actor_id, action, entity, entity_id, details, ip_address)
                 VALUES (:actor_type, :actor_id, :action, :entity, :entity_id, :details, :ip)'
            );
            $stmt->execute([
                ':actor_type' => in_array($actorType, ['admin', 'user', 'system'], true) ? $actorType : 'system',
                ':actor_id' => $actorId,
                ':action' => substr($action, 0, 120),
                ':entity' => $entity !== null ? substr($entity, 0, 60) : null,
                ':entity_id' => $entityId,
                ':details' => $details,
                ':ip' => $ip,
            ]);
        } catch (Throwable) {
            // Audit logging should never crash the primary business action.
        }
    }

    public static function notify(
        PDO $pdo,
        ?int $userId,
        bool $forAdmin,
        string $type,
        string $title,
        ?string $body = null,
        ?string $link = null
    ): void {
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO notifications (user_id, for_admin, type, title, body, link)
                 VALUES (:user_id, :for_admin, :type, :title, :body, :link)'
            );
            $stmt->execute([
                ':user_id' => $userId,
                ':for_admin' => $forAdmin ? 1 : 0,
                ':type' => substr($type, 0, 60),
                ':title' => substr($title, 0, 190),
                ':body' => $body,
                ':link' => $link !== null ? substr($link, 0, 255) : null,
            ]);
        } catch (Throwable) {
            // Notifications should never crash the primary business action.
        }
    }
}

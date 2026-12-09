<?php
declare(strict_types=1);

final class Upload
{
    private const DOC_MIME_MAP = [
        'application/pdf' => 'pdf',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
    ];

    private const IMAGE_MIME_MAP = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    public static function storeUploadedFile(
        array $file,
        string $subDir,
        array $uploadsConfig,
        bool $imagesOnly = false
    ): array {
        if (!isset($file['error']) || is_array($file['error'])) {
            throw new RuntimeException('Invalid upload payload.');
        }

        if ($file['error'] !== UPLOAD_ERR_OK) {
            throw new RuntimeException('File upload failed with error code ' . (int) $file['error'] . '.');
        }

        $size = (int) ($file['size'] ?? 0);
        $maxBytes = (int) ($uploadsConfig['max_bytes'] ?? (5 * 1024 * 1024));
        if ($size <= 0 || $size > $maxBytes) {
            throw new RuntimeException('File size must be between 1 byte and ' . round($maxBytes / (1024 * 1024), 1) . ' MB.');
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            throw new RuntimeException('Uploaded temporary file is invalid.');
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeType = (string) $finfo->file($tmpPath);
        $allowedMap = $imagesOnly ? self::IMAGE_MIME_MAP : self::DOC_MIME_MAP;

        if (!isset($allowedMap[$mimeType])) {
            throw new RuntimeException(
                $imagesOnly
                    ? 'Unsupported image type. Allowed: JPG, PNG, WEBP.'
                    : 'Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX.'
            );
        }

        $ext = $allowedMap[$mimeType];
        $safeSubDir = preg_replace('/[^a-z0-9_-]/i', '', $subDir) ?: 'misc';
        $baseDir = rtrim((string) ($uploadsConfig['base_dir'] ?? dirname(__DIR__) . '/uploads'), '\\/');
        $targetDir = $baseDir . DIRECTORY_SEPARATOR . $safeSubDir;

        if (!is_dir($targetDir) && !mkdir($targetDir, 0750, true) && !is_dir($targetDir)) {
            throw new RuntimeException('Unable to create upload storage directory.');
        }

        $storedName = date('Ymd_His') . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $relativePath = $safeSubDir . '/' . $storedName;
        $fullPath = $targetDir . DIRECTORY_SEPARATOR . $storedName;

        if (!move_uploaded_file($tmpPath, $fullPath)) {
            throw new RuntimeException('Failed to store uploaded file.');
        }

        $checksum = hash_file('sha256', $fullPath) ?: null;
        $originalName = basename((string) ($file['name'] ?? $storedName));
        $originalName = preg_replace('/[^\w.\- ()]/u', '_', $originalName) ?: $storedName;

        return [
            'original_name' => substr($originalName, 0, 255),
            'stored_path' => $relativePath,
            'mime_type' => $mimeType,
            'size_bytes' => $size,
            'checksum_sha256' => $checksum,
        ];
    }

    public static function resolveAbsolutePath(string $relativePath, array $uploadsConfig): ?string
    {
        $clean = str_replace(['\\', "\0"], ['/', ''], $relativePath);
        if ($clean === '' || str_contains($clean, '..') || str_starts_with($clean, '/')) {
            return null;
        }
        $baseDir = realpath((string) ($uploadsConfig['base_dir'] ?? dirname(__DIR__) . '/uploads'));
        if ($baseDir === false) {
            return null;
        }
        $full = realpath($baseDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $clean));
        if ($full === false || !str_starts_with($full, $baseDir) || !is_file($full)) {
            return null;
        }
        return $full;
    }
}

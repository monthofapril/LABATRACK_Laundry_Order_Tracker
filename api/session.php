<?php
// Keeps login sessions in the database. Vercel can answer each request from a
// different server, so PHP's default session files would be lost.

class DbSessionHandler implements SessionHandlerInterface {
    private const LIFETIME = 28800; // 8 hours

    public function open(string $path, string $name): bool { return true; }
    public function close(): bool { return true; }

    public function read(string $id): string|false {
        $stmt = db()->prepare("SELECT data FROM sessions WHERE session_id = ? AND expires_at > ?");
        $stmt->execute([$id, time()]);
        return (string) $stmt->fetchColumn();
    }

    public function write(string $id, string $data): bool {
        if ($data === '') {
            return $this->destroy($id); // nothing to remember for visitors
        }
        $stmt = db()->prepare("REPLACE INTO sessions (session_id, data, expires_at) VALUES (?, ?, ?)");
        return $stmt->execute([$id, $data, time() + self::LIFETIME]);
    }

    public function destroy(string $id): bool {
        return db()->prepare("DELETE FROM sessions WHERE session_id = ?")->execute([$id]);
    }

    public function gc(int $max_lifetime): int|false {
        $stmt = db()->prepare("DELETE FROM sessions WHERE expires_at <= ?");
        $stmt->execute([time()]);
        return $stmt->rowCount();
    }
}
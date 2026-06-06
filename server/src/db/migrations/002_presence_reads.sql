-- Bosqich 2: mavjudlik (last_seen) va o'qilganlik kursori (last_read_seq)
ALTER TABLE users ADD COLUMN last_seen TEXT;
ALTER TABLE conversation_members ADD COLUMN last_read_seq INTEGER NOT NULL DEFAULT 0;

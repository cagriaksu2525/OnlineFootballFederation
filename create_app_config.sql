-- Uygulama genel ayarları tablosu
CREATE TABLE IF NOT EXISTS app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Herkese okuma izni (uygulama açılışında kontrol için)
ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Herkes okuyabilir" ON app_config
    FOR SELECT USING (true);

-- Minimum versiyon kaydını ekle
-- Bu değeri her yeni sürümde güncellemen yeterli
INSERT INTO app_config (key, value) 
VALUES ('min_version', '1.1.27')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();

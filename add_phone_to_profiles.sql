-- Add phone number for WhatsApp Click-to-Chat
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS phone_number TEXT,
ADD COLUMN IF NOT EXISTS whatsapp_enabled BOOLEAN DEFAULT TRUE;

-- Comment on columns for clarity
COMMENT ON COLUMN profiles.phone_number IS 'International format phone number (e.g., 905321234567) for WhatsApp contact.';
COMMENT ON COLUMN profiles.whatsapp_enabled IS 'Whether the user wants to show the WhatsApp button to opponents.';

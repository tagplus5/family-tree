-- A missing preference follows the current browser until the member chooses a language.
ALTER TABLE members ADD COLUMN ui_locale TEXT CHECK (ui_locale IN ('en', 'ru', 'uk', 'es'));

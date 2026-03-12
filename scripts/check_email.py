#!/usr/bin/env python3
"""
E-Mail-Check: IMAP-Abfrage für henriksecretary@gmail.com
- Holt ungelesene E-Mails aus INBOX
- Filtert nach erlaubten Absendern
- Löscht alle anderen E-Mails
"""

import imaplib
import email
from email.header import decode_header
import json
import os
import sys
from pathlib import Path

# --- Konfiguration ---
IMAP_HOST = "imap.gmail.com"
IMAP_PORT = 993
EMAIL_ACCOUNT = "henriksecretary@gmail.com"
MAX_EMAILS = 20
MAX_RETRIES = 3

ALLOWED_SENDERS = [
    "henrik.franken@detecon.com",
    "franken58@gmx.de",
]

# --- Hilfsfunktionen ---

def load_password():
    """Lädt IMAP_PASSWORD aus Umgebung oder .env-Datei."""
    pw = os.environ.get("IMAP_PASSWORD")
    if pw:
        return pw
    env_path = Path.home() / ".openclaw" / ".env"
    if env_path.exists():
        for line in env_path.read_text().splitlines():
            if line.startswith("IMAP_PASSWORD="):
                return line.split("=", 1)[1].strip().strip("'\"")
    return None


def decode_mime_header(raw):
    """Dekodiert MIME-kodierte Header (Betreff, Absender)."""
    if raw is None:
        return ""
    parts = decode_header(raw)
    decoded = []
    for part, charset in parts:
        if isinstance(part, bytes):
            decoded.append(part.decode(charset or "utf-8", errors="replace"))
        else:
            decoded.append(part)
    return " ".join(decoded)


def extract_sender_email(from_header):
    """Extrahiert die E-Mail-Adresse aus dem From-Header."""
    if "<" in from_header and ">" in from_header:
        return from_header.split("<")[1].split(">")[0].strip().lower()
    return from_header.strip().lower()


def get_text_body(msg):
    """Extrahiert den Text-Body (plain oder html) aus einer E-Mail."""
    if msg.is_multipart():
        for part in msg.walk():
            ct = part.get_content_type()
            if ct == "text/plain":
                payload = part.get_payload(decode=True)
                if payload:
                    charset = part.get_content_charset() or "utf-8"
                    return payload.decode(charset, errors="replace")
        # Fallback: HTML
        for part in msg.walk():
            if part.get_content_type() == "text/html":
                payload = part.get_payload(decode=True)
                if payload:
                    charset = part.get_content_charset() or "utf-8"
                    return payload.decode(charset, errors="replace")[:500]
    else:
        payload = msg.get_payload(decode=True)
        if payload:
            charset = msg.get_content_charset() or "utf-8"
            return payload.decode(charset, errors="replace")
    return "(kein Text)"


def summarize_body(text, max_len=200):
    """Kürzt den Body auf eine Zusammenfassung."""
    text = text.strip().replace("\r\n", "\n").replace("\n\n", "\n")
    if len(text) > max_len:
        return text[:max_len] + "…"
    return text


def run(json_output=False):
    password = load_password()
    if not password:
        msg = "FEHLER: IMAP_PASSWORD nicht gefunden (weder in $IMAP_PASSWORD noch in ~/.openclaw/.env)"
        if json_output:
            print(json.dumps({"status": "error", "error": msg}))
        else:
            print(msg)
        sys.exit(1)

    important_emails = []
    deleted_count = 0
    errors = []

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            if not json_output:
                print(f"Verbinde mit {IMAP_HOST}… (Versuch {attempt}/{MAX_RETRIES})")
            mail = imaplib.IMAP4_SSL(IMAP_HOST, IMAP_PORT)
            mail.login(EMAIL_ACCOUNT, password)
            mail.select("INBOX")

            status, data = mail.search(None, "UNSEEN")
            if status != "OK":
                raise Exception(f"IMAP SEARCH fehlgeschlagen: {status}")

            msg_ids = data[0].split()
            if not msg_ids:
                if not json_output:
                    print("Keine ungelesenen E-Mails.")
                mail.logout()
                break

            msg_ids = msg_ids[-MAX_EMAILS:]
            if not json_output:
                print(f"{len(msg_ids)} ungelesene E-Mail(s) gefunden.")

            for msg_id in msg_ids:
                status, msg_data = mail.fetch(msg_id, "(BODY.PEEK[])")
                if status != "OK":
                    continue

                raw_email = msg_data[0][1]
                msg = email.message_from_bytes(raw_email)

                from_raw = decode_mime_header(msg.get("From", ""))
                sender_addr = extract_sender_email(from_raw)
                subject = decode_mime_header(msg.get("Subject", "(kein Betreff)"))
                date_str = msg.get("Date", "")

                if sender_addr in ALLOWED_SENDERS:
                    body = get_text_body(msg)
                    important_emails.append({
                        "von": from_raw,
                        "betreff": subject,
                        "datum": date_str,
                        "zusammenfassung": summarize_body(body),
                    })
                    mail.store(msg_id, "+FLAGS", "\\Seen")
                else:
                    mail.store(msg_id, "+FLAGS", "\\Deleted")
                    deleted_count += 1

            mail.expunge()
            mail.logout()
            if not json_output:
                print("Verbindung geschlossen.")
            break

        except imaplib.IMAP4.error as e:
            errors.append(f"Versuch {attempt}: IMAP-Fehler: {e}")
            if not json_output:
                print(f"IMAP-Fehler (Versuch {attempt}): {e}")
        except Exception as e:
            errors.append(f"Versuch {attempt}: {e}")
            if not json_output:
                print(f"Fehler (Versuch {attempt}): {e}")

        if attempt == MAX_RETRIES:
            if not json_output:
                print(f"Alle {MAX_RETRIES} Versuche fehlgeschlagen.")

    # --- Ergebnis ---
    result = {
        "status": "ok" if not errors else "partial_error",
        "wichtige_emails": important_emails,
        "anzahl_wichtig": len(important_emails),
        "anzahl_geloescht": deleted_count,
        "fehler": errors,
    }

    if json_output:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print("\n" + "=" * 60)
        print("ERGEBNIS")
        print("=" * 60)

        if important_emails:
            print(f"\n{len(important_emails)} wichtige E-Mail(s):\n")
            for i, em in enumerate(important_emails, 1):
                print(f"  [{i}] Von: {em['von']}")
                print(f"      Betreff: {em['betreff']}")
                print(f"      Datum: {em['datum']}")
                print(f"      Zusammenfassung: {em['zusammenfassung']}")
                print()
        else:
            print("\nKeine wichtigen E-Mails von erlaubten Absendern.")

        print(f"{deleted_count} E-Mail(s) von unbekannten Absendern gelöscht.")

        if errors:
            print(f"\nFehler waehrend der Ausfuehrung:")
            for err in errors:
                print(f"  - {err}")

    return important_emails


if __name__ == "__main__":
    use_json = "--json" in sys.argv
    run(json_output=use_json)

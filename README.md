# Haushaltsbuch

Einfache Haushaltsbuch-App fürs Handy und den Computer (PWA): Ausgaben und Einnahmen erfassen,
Dashboard mit Jahres- und Monatsübersicht, eigene Kategorien, Suche, Belege als Foto/PDF,
Einkäufe auf mehrere Kategorien aufteilen, Belege scannen.

Die Daten liegen in einer eigenen Supabase-Datenbank, die App selbst läuft kostenlos über GitHub Pages.

**Einrichtung:** siehe [ANLEITUNG.md](ANLEITUNG.md) (Schritt für Schritt, ohne Programmierkenntnisse).

## Beleg scannen

Im Reiter „Erfassen“ liest „📷 Beleg scannen“ ein Foto oder PDF direkt im Browser aus (Tesseract.js, deutsche Sprachdaten; kein Server, keine Kosten).
Betrag, Datum und Händler werden per Regeln erkannt (`beleg-scan.js`), die Kategorie kommt aus den bisherigen Buchungen beim selben Händler.
Digitale PDF-Rechnungen werden ohne Texterkennung direkt gelesen (pdf.js). Der gescannte Beleg wird beim Speichern angehängt.

# Haushaltsbuch

Persönliche Haushaltsbuch-App (PWA) mit Supabase. Läuft über GitHub Pages.

## Beleg scannen

Im Reiter „Erfassen“ liest „📷 Beleg scannen“ ein Foto oder PDF direkt im Browser aus (Tesseract.js, deutsche Sprachdaten; kein Server, keine Kosten).
Betrag, Datum und Händler werden per Regeln erkannt (`beleg-scan.js`), die Kategorie kommt aus den bisherigen Buchungen beim selben Händler.
Digitale PDF-Rechnungen werden ohne Texterkennung direkt gelesen (pdf.js). Der gescannte Beleg wird beim Speichern angehängt.

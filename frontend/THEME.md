# Theme & Design-System

Alle Farben und Design-Elemente werden zentral gesteuert über CSS-Variablen.

## 🎨 Hauptfarbe ändern

Um die Hauptfarbe der Anwendung zu ändern (z.B. von Magenta auf Grün):

1. Öffne `app/globals.css`
2. Ändere die CSS-Variable `--primary`:

```css
:root {
  --primary: #10B981;        /* Grün statt Magenta */
  --primary-light: #34D399;  /* Helles Grün */
  --primary-dark: #059669;   /* Dunkles Grün */
  --primary-hover: #059669;  /* Hover-Farbe */
}
```

**Alle Komponenten werden automatisch aktualisiert!**

## 📋 Verfügbare CSS-Variablen

### Primärfarben
- `--primary` - Hauptfarbe
- `--primary-light` - Helle Variante
- `--primary-dark` - Dunkle Variante
- `--primary-hover` - Hover-Farbe

### Status-Farben
- `--success` - Erfolg (Grün)
- `--warning` - Warnung (Gelb)
- `--error` - Fehler (Rot)
- `--info` - Information (Blau)

### Grautöne
- `--gray-50` bis `--gray-900` - Graustufen

### Text & Hintergrund
- `--text-primary` - Haupttext
- `--text-secondary` - Sekundärtext
- `--text-tertiary` - Tertiärtext
- `--text-inverse` - Inverser Text (weiß)
- `--background` - Haupt-Hintergrund
- `--background-secondary` - Sekundär-Hintergrund

## 🎯 Verwendung in Komponenten

### Tailwind-Klassen
```tsx
// Primärfarbe
<button className="bg-primary text-text-inverse hover:bg-primary-hover">
  Button
</button>

// Status-Farben
<div className="bg-success text-white">Erfolg</div>
<div className="bg-warning text-white">Warnung</div>
<div className="bg-error text-white">Fehler</div>
```

### CSS-Variablen direkt
```tsx
<div style={{ color: 'var(--primary)' }}>
  Text in Primärfarbe
</div>
```

## 📝 Theme-Konfiguration

Die vollständige Theme-Konfiguration findest du in:
- `lib/theme.ts` - TypeScript Theme-Definition
- `app/globals.css` - CSS-Variablen
- `tailwind.config.ts` - Tailwind-Integration

## 🔄 Migration

Alle hardcodierten Farben wurden durch Theme-Klassen ersetzt:
- `bg-[#E20074]` → `bg-primary`
- `text-[#E20074]` → `text-primary`
- `hover:bg-[#B8005C]` → `hover:bg-primary-hover`

## 💡 Tipps

- Ändere nur die CSS-Variablen in `globals.css`, nicht die Tailwind-Klassen in Komponenten
- Für neue Komponenten: Verwende immer Theme-Klassen statt hardcodierter Farben
- Teste nach Farbänderungen alle Seiten, um sicherzustellen, dass alles korrekt aussieht


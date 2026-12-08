import React, { useEffect } from 'react'
import { BookOpen, X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

interface SongFormatGuideProps {
  isOpen: boolean
  onClose: () => void
}

interface GuideRule {
  title: string
  description: string
  examples: string[]
  note?: string
}

// Reglas que entiende el editor (ver src/music/chordPro.ts). Mantener sincronizado si cambia el formato.
const RULES: GuideRule[] = [
  {
    title: '1. Acordes',
    description:
      'Escribe el acorde entre corchetes justo antes de la sílaba donde cambia. Se mostrará arriba de esa sílaba.',
    examples: ['Por en[G]cima del [D]sol', '[Am]Santo, [F]santo'],
    note: 'Formatos válidos: C, Am, G7, Cmaj7, Dsus4, F#m, Bb, D/F#. También en latino: Do, Rem, Sol/Si.'
  },
  {
    title: '2. Acorde al final, sin letra',
    description: 'Pon el acorde pegado al final de la línea; se dibuja arriba, después de la última palabra.',
    examples: ['[C]en todas[D]']
  },
  {
    title: '3. Secciones',
    description: 'El nombre de la sección va solo en su propia línea, entre corchetes.',
    examples: ['[Intro]', '[Verso 1]', '[Pre-Coro]', '[Coro]', '[Puente]', '[Instrumental]', '[Final]']
  },
  {
    title: '4. Repetir una sección',
    description:
      'Escribe solo el nombre de la sección, sin letra debajo. La app la enlaza con la que ya escribiste antes.',
    examples: ['[Coro]', '', '[Verso 2]', '...', '', '[Coro]']
  },
  {
    title: '5. Duración de una sección (opcional)',
    description: 'Sirve para el auto-scroll. Indica los segundos junto al nombre.',
    examples: ['[Intro]{30}', '[Verso 1 25s]']
  },
  {
    title: '6. Líneas de solo acordes',
    description:
      'Para intros, interludios o solos. Si en la línea solo hay acordes y símbolos, todo se muestra en una sola fila.',
    examples: ['[C] [G] [Am] [F]', '// [C] [Dm] [Bb] [F] //', '| [C] | [G] | x2', '|: [Am] % [F] :|'],
    note: 'Símbolos permitidos: // | |: :| % - . ( ) y repeticiones x2, 2x.'
  },
  {
    title: '7. Repeticiones (x2, x3)',
    description: 'Escríbelas SIN corchetes. Entre corchetes la app las confunde con un acorde.',
    examples: ['✅  [C] [G] x2', '❌  [C] [G] [x2]']
  },
  {
    title: '8. Pegar una canción de internet',
    description:
      'Si la copiaste con los acordes en un renglón y la letra en el de abajo, pégala tal cual y pulsa "Auto-formato".',
    examples: ['G        D', 'Por encima del sol']
  }
]

const TIPS = [
  'El título, artista, tono, cejilla y BPM van en los campos de arriba; no hace falta escribirlos en la letra.',
  'Los corchetes [ ] se usan solo para acordes y secciones. Para notas usa paréntesis: (solo voz), (suave).',
  'Revisa la "Vista Previa en Vivo" mientras escribes: lo que ves ahí es lo que verán los músicos.'
]

export const SongFormatGuide: React.FC<SongFormatGuideProps> = ({ isOpen, onClose }) => {
  const { themeConfig } = useTheme()

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-3 sm:p-6" onMouseDown={onClose}>
      <div
        onMouseDown={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Guía para escribir canciones"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <BookOpen className={`w-5 h-5 ${themeConfig.primaryText}`} />
            <h2 className="text-base font-bold text-white">Guía para escribir canciones</h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg cursor-pointer" title="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
          {RULES.map(rule => (
            <section key={rule.title} className="space-y-1.5">
              <h3 className={`text-sm font-bold ${themeConfig.primaryText}`}>{rule.title}</h3>
              <p className="text-xs sm:text-sm text-zinc-300">{rule.description}</p>
              <pre className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono text-zinc-200 whitespace-pre-wrap">
                {rule.examples.join('\n')}
              </pre>
              {rule.note && <p className="text-[11px] sm:text-xs text-zinc-500">{rule.note}</p>}
            </section>
          ))}

          <section className="space-y-1.5 border-t border-zinc-800 pt-4">
            <h3 className="text-sm font-bold text-white">Consejos</h3>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-zinc-300">
              {TIPS.map(t => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}

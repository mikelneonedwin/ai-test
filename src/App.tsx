import { useState, useRef, useEffect, useMemo, type FormEvent } from 'react'
import { useGame } from './hooks/useGame'

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? 'var(--danger)' : 'none'} stroke="var(--danger)" strokeWidth="2">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  )
}

function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const colors: Record<string, string> = {
    easy: 'var(--success)',
    medium: 'var(--accent)',
    hard: 'var(--secondary)',
  }
  return (
    <span
      className="diff-badge"
      style={{ '--badge-color': colors[difficulty] ?? 'var(--text)' } as React.CSSProperties}
    >
      {difficulty}
    </span>
  )
}

function MenuScreen({
  onStartClassic,
  onStartLava,
}: {
  onStartClassic: () => void
  onStartLava: () => void
}) {
  return (
    <div className="screen menu-screen">
      <div className="menu-content">
        <h1 className="game-title">QuickMath</h1>
        <p className="game-subtitle">Challenge</p>
        <div className="menu-rules">
          <p>Solve equations before time runs out</p>
          <p>3 lives &bull; 5 seconds per question</p>
          <p>Difficulty increases every 10 correct</p>
        </div>
        <div className="menu-modes">
          <button className="btn btn-primary" onClick={onStartClassic}>
            Classic
          </button>
          <button className="btn btn-lava" onClick={onStartLava}>
            <span className="lava-icon">🌋</span> The Number Is Lava
          </button>
        </div>
      </div>
    </div>
  )
}

function GameOverScreen({
  score,
  correctAnswers,
  highestCombo,
  mode,
  onRestart,
}: {
  score: number
  correctAnswers: number
  highestCombo: number
  mode: 'classic' | 'lava'
  onRestart: () => void
}) {
  return (
    <div className="screen gameover-screen">
      <div className="gameover-content">
        <h1 className="gameover-title">Game Over</h1>
        <div className="gameover-score">{score}</div>
        <div className="gameover-stats">
          <div className="stat">
            <span className="stat-label">Correct</span>
            <span className="stat-value">{correctAnswers}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Best Combo</span>
            <span className="stat-value">{highestCombo}</span>
          </div>
        </div>
        <div className="menu-modes">
          <button className="btn btn-primary" onClick={onRestart}>
            Play Again
          </button>
        </div>
        <p className="gameover-mode">Mode: {mode === 'lava' ? 'The Number Is Lava' : 'Classic'}</p>
      </div>
    </div>
  )
}

const BUBBLE_COLORS = [
  { bg: '#ff6b35', text: '#fff' },
  { bg: '#e02050', text: '#fff' },
  { bg: '#ff9e00', text: '#1a1a2e' },
  { bg: '#ff4757', text: '#fff' },
]

function LavaPit({
  choices,
  timerKey,
  onSelect,
}: {
  choices: number[]
  timerKey: number
  onSelect: (value: number) => void
}) {
  const positions = useMemo(() => {
    const cols = [
      { left: 10, top: 5 },
      { left: 52, top: 5 },
      { left: 10, top: 42 },
      { left: 52, top: 42 },
    ]
    const seed = timerKey * 7
    return choices.map((_, i) => {
      const base = cols[i]
      return {
        left: base.left + ((seed * (i + 1) * 3) % 16),
        top: base.top + ((seed * (i + 1) * 7) % 14),
        delay: ((seed * (i + 1) * 11) % 12) / 10,
      }
    })
  }, [timerKey, choices])

  return (
    <div className="lava-pit">
      {choices.map((choice, i) => (
        <button
          key={`${timerKey}-${i}`}
          className="lava-choice"
          style={{
            left: `${positions[i].left}%`,
            top: `${positions[i].top}%`,
            animationDelay: `${positions[i].delay}s`,
            background: BUBBLE_COLORS[i].bg,
            color: BUBBLE_COLORS[i].text,
          }}
          onClick={() => onSelect(choice)}
          type="button"
        >
          {choice}
        </button>
      ))}
    </div>
  )
}

export default function App() {
  const game = useGame()
  const inputRef = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState('')
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null)

  useEffect(() => {
    if (game.status === 'playing') {
      inputRef.current?.focus()
    }
  }, [game.status, game.timerKey, game.mode])

  useEffect(() => {
    if (feedback) {
      const id = setTimeout(() => setFeedback(null), 300)
      return () => clearTimeout(id)
    }
  }, [feedback])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (game.status !== 'playing') return
    const val = parseInt(input, 10)
    if (isNaN(val)) return

    const correct = val === game.question.answer
    setFeedback(correct ? 'correct' : 'wrong')
    game.submitAnswer(val)
    setInput('')
  }

  function handleLavaSelect(value: number) {
    if (game.status !== 'playing') return
    const correct = value === game.question.answer
    setFeedback(correct ? 'correct' : 'wrong')
    game.submitAnswer(value)
  }

  const timerPct = (game.timeLeft / game.totalTime) * 100
  const timerColor =
    game.timeLeft <= 1 ? 'var(--danger)' : game.timeLeft <= 3 ? 'var(--accent)' : 'var(--primary)'

  if (game.status === 'menu') {
    return (
      <MenuScreen
        onStartClassic={() => game.startGame('classic')}
        onStartLava={() => game.startGame('lava')}
      />
    )
  }

  if (game.status === 'gameover') {
    return (
      <GameOverScreen
        score={game.score}
        correctAnswers={game.correctAnswers}
        highestCombo={game.highestCombo}
        mode={game.mode}
        onRestart={game.restartGame}
      />
    )
  }

  return (
    <div className="screen game-screen">
      <div className="game-header">
        <div className="lives">
          {Array.from({ length: 3 }, (_, i) => (
            <Heart key={i} filled={i < game.lives} />
          ))}
        </div>
        <div className="score-display">{game.score}</div>
        <DifficultyBadge difficulty={game.difficulty} />
      </div>

      <div className="timer-track">
        <div
          key={game.timerKey}
          className="timer-bar"
          style={{
            width: `${timerPct}%`,
            background: timerColor,
          }}
        />
      </div>

      <div className={`equation-area ${feedback ?? ''}`}>
        <div className="equation-text">
          {game.question.a} <span className="op">{game.question.operator}</span> {game.question.b}
        </div>
        <div className="equation-eq">= ?</div>
      </div>

      {game.mode === 'classic' ? (
        <form className="answer-form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            className="answer-input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/[^0-9-]/g, ''))}
            placeholder="?"
          />
        </form>
      ) : (
        <LavaPit
          choices={game.choices}
          timerKey={game.timerKey}
          onSelect={handleLavaSelect}
        />
      )}

      {game.combo > 1 && (
        <div className="combo-display" key={game.combo}>
          <span className="combo-fire">🔥</span> x{game.combo}
        </div>
      )}
    </div>
  )
}

import { useReducer, useEffect, useCallback, useRef } from 'react'

type Difficulty = 'easy' | 'medium' | 'hard'
type Operator = '+' | '-' | '×' | '÷'

interface Question {
  a: number
  b: number
  operator: Operator
  answer: number
}

const TOTAL_TIME = 5

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function generateQuestion(difficulty: Difficulty): Question {
  const ranges: Record<Difficulty, [number, number]> = {
    easy: [100, 299],
    medium: [100, 599],
    hard: [100, 999],
  }
  const operators: Record<Difficulty, Operator[]> = {
    easy: ['+', '-'],
    medium: ['+', '-', '×'],
    hard: ['+', '-', '×', '÷'],
  }

  const [min, max] = ranges[difficulty]
  const ops = operators[difficulty]
  const op = ops[rand(0, ops.length - 1)]

  let a: number
  let b: number
  let answer: number

  switch (op) {
    case '+':
      a = rand(min, max)
      b = rand(min, max)
      answer = a + b
      break
    case '-':
      a = rand(min, max)
      b = rand(min, a)
      answer = a - b
      break
    case '×':
      a = rand(min, Math.min(max, 12))
      b = rand(min, Math.min(max, 12))
      answer = a * b
      break
    case '÷': {
      const maxDiv = Math.min(12, max)
      b = rand(1, maxDiv)
      const maxQ = Math.floor(max / b)
      answer = rand(1, maxQ)
      a = b * answer
      break
    }
    default:
      a = 0; b = 0; answer = 0
  }

  return { a, b, operator: op, answer }
}

function generateChoices(answer: number, difficulty: Difficulty): number[] {
  const offsetPools: Record<Difficulty, number[]> = {
    easy: [1, 2, 3, 5, 10],
    medium: [2, 5, 10, 20, 25],
    hard: [5, 10, 20, 50, 100],
  }
  const pool = offsetPools[difficulty]
  const distractors = new Set<number>()
  let attempts = 50

  while (distractors.size < 3 && attempts > 0) {
    attempts--
    const offset = pool[rand(0, pool.length - 1)]
    const sign = Math.random() < 0.5 ? 1 : -1
    const d = answer + offset * sign
    if (d !== answer && d >= 0 && !distractors.has(d)) {
      distractors.add(d)
    }
  }

  let fallback = 1
  while (distractors.size < 3) {
    for (const sign of [1, -1]) {
      const d = answer + fallback * sign
      if (d !== answer && d >= 0 && !distractors.has(d)) {
        distractors.add(d)
      }
      if (distractors.size >= 3) break
    }
    fallback++
  }

  const choices = [answer, ...Array.from(distractors)]
  for (let i = choices.length - 1; i > 0; i--) {
    const j = rand(0, i)
    ;[choices[i], choices[j]] = [choices[j], choices[i]]
  }
  return choices
}

function getDifficulty(correct: number): Difficulty {
  if (correct < 10) return 'easy'
  if (correct < 20) return 'medium'
  return 'hard'
}

interface GameState {
  status: 'menu' | 'playing' | 'gameover'
  mode: 'classic' | 'lava'
  score: number
  lives: number
  difficulty: Difficulty
  timeLeft: number
  question: Question
  choices: number[]
  correctAnswers: number
  combo: number
  highestCombo: number
  timerKey: number
}

type Action =
  | { type: 'START_GAME'; mode: 'classic' | 'lava' }
  | { type: 'TICK' }
  | { type: 'SUBMIT_ANSWER'; answer: number }

function nextQ(state: GameState): GameState {
  const d = getDifficulty(state.correctAnswers)
  const q = generateQuestion(d)
  return {
    ...state,
    difficulty: d,
    question: q,
    timeLeft: TOTAL_TIME,
    timerKey: state.timerKey + 1,
    choices: state.mode === 'lava' ? generateChoices(q.answer, d) : [],
  }
}

const initialQuestion = generateQuestion('easy')

const initialState: GameState = {
  status: 'menu',
  mode: 'classic',
  score: 0,
  lives: 3,
  difficulty: 'easy',
  timeLeft: TOTAL_TIME,
  question: initialQuestion,
  choices: [],
  correctAnswers: 0,
  combo: 0,
  highestCombo: 0,
  timerKey: 0,
}

function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'START_GAME': {
      const q = generateQuestion('easy')
      return {
        ...initialState,
        status: 'playing',
        mode: action.mode,
        question: q,
        timeLeft: TOTAL_TIME,
        timerKey: 1,
        choices: action.mode === 'lava' ? generateChoices(q.answer, 'easy') : [],
      }
    }

    case 'TICK': {
      if (state.status !== 'playing') return state
      if (state.timeLeft <= 1) {
        const newLives = state.lives - 1
        if (newLives <= 0) {
          return {
            ...state,
            lives: 0,
            timeLeft: 0,
            status: 'gameover',
            combo: 0,
          }
        }
        return { ...nextQ(state), lives: newLives, combo: 0 }
      }
      return { ...state, timeLeft: state.timeLeft - 1 }
    }

    case 'SUBMIT_ANSWER': {
      if (state.status !== 'playing') return state
      if (action.answer !== state.question.answer) {
        const newLives = state.lives - 1
        if (newLives <= 0) {
          return { ...state, lives: 0, status: 'gameover', combo: 0 }
        }
        return { ...nextQ(state), lives: newLives, combo: 0 }
      }
      const newCombo = state.combo + 1
      const newCorrect = state.correctAnswers + 1
      const newScore = state.score + 10 + newCombo * 2
      return {
        ...state,
        ...nextQ({ ...state, correctAnswers: newCorrect }),
        score: newScore,
        combo: newCombo,
        highestCombo: Math.max(state.highestCombo, newCombo),
        correctAnswers: newCorrect,
      }
    }

    default:
      return state
  }
}

export function useGame() {
  const [state, dispatch] = useReducer(gameReducer, initialState)
  const modeRef = useRef<'classic' | 'lava'>('classic')

  useEffect(() => {
    if (state.status !== 'playing') return
    const id = setInterval(() => dispatch({ type: 'TICK' }), 1000)
    return () => clearInterval(id)
  }, [state.status, state.timerKey])

  const startGame = useCallback((mode: 'classic' | 'lava') => {
    modeRef.current = mode
    dispatch({ type: 'START_GAME', mode })
  }, [])

  const restartGame = useCallback(() => {
    dispatch({ type: 'START_GAME', mode: modeRef.current })
  }, [])

  const submitAnswer = useCallback(
    (answer: number) => dispatch({ type: 'SUBMIT_ANSWER', answer }),
    [],
  )

  return { ...state, totalTime: TOTAL_TIME, startGame, restartGame, submitAnswer }
}

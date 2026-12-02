import { useCallback, useReducer } from 'react'

const sameDraft = (first, second) => JSON.stringify(first) === JSON.stringify(second)
const endsTextUnit = (value) => /[\s.!?;:]+$/.test(value)

const createHistoryState = (draft) => ({ draft, past: [], future: [], lastTextKey: null, lastTextAt: 0 })

const historyReducer = (state, action) => {
  if (action.type === 'reset') return createHistoryState(action.draft)
  if (action.type === 'undo') {
    if (!state.past.length) return state
    return { ...state, draft: state.past.at(-1), past: state.past.slice(0, -1), future: [state.draft, ...state.future], lastTextKey: null }
  }
  if (action.type === 'redo') {
    if (!state.future.length) return state
    return { ...state, draft: state.future[0], past: [...state.past, state.draft].slice(-action.limit), future: state.future.slice(1), lastTextKey: null }
  }

  const nextDraft = typeof action.updater === 'function' ? action.updater(state.draft) : action.updater
  if (sameDraft(state.draft, nextDraft)) return state

  const history = action.history
  const currentText = history?.type === 'text' ? String(history.getText(state.draft) || '') : ''
  const startsNewTextUnit = history?.type === 'text' && (history.key !== state.lastTextKey || action.timestamp - state.lastTextAt > 750 || endsTextUnit(currentText))
  const past = history?.type !== 'text' || startsNewTextUnit ? [...state.past, state.draft].slice(-action.limit) : state.past

  return {
    draft: nextDraft,
    past,
    future: [],
    lastTextKey: history?.type === 'text' ? history.key : null,
    lastTextAt: history?.type === 'text' ? action.timestamp : 0,
  }
}

export const useResumeHistory = (initialDraft, limit = 100) => {
  const [state, dispatch] = useReducer(historyReducer, initialDraft, createHistoryState)
  const updateDraft = useCallback((updater, history) => dispatch({ type: 'update', updater, history, limit, timestamp: Date.now() }), [limit])
  const resetHistory = useCallback((draft) => dispatch({ type: 'reset', draft }), [])
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo', limit }), [limit])

  return { draft: state.draft, updateDraft, resetHistory, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 }
}

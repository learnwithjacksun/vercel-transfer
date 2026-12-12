import { create } from 'zustand'

type TokenState = {
  sourceToken: string
  destToken: string
  setSourceToken: (t: string) => void
  setDestToken: (t: string) => void
}

// Kept in memory only so tokens never touch localStorage.
export const useTokens = create<TokenState>((set) => ({
  sourceToken: '',
  destToken: '',
  setSourceToken: (sourceToken) => set({ sourceToken: sourceToken.trim() }),
  setDestToken: (destToken) => set({ destToken: destToken.trim() }),
}))

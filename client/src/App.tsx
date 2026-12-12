import { Route, Routes } from 'react-router-dom'
import { TransferPage } from './pages/TransferPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<TransferPage />} />
    </Routes>
  )
}

export default App

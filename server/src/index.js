import cors from 'cors'
import express from 'express'
import vercelRouter from './routes/vercel.js'

const app = express()
const PORT = process.env.PORT || 5000

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim())
app.use(cors({ origin: allowedOrigins }))
app.use(express.json())

app.get('/', (req, res) => {
  res.json({ message: 'Server is running' })
})

app.use('/api', vercelRouter)

app.use((err, req, res, _next) => {
  if (err.response) {
    const { status, data } = err.response
    return res.status(status).json({
      error: {
        code: data?.error?.code ?? 'vercel_error',
        message: data?.error?.message ?? `Vercel API error (${status})`,
      },
    })
  }
  const status = err.status ?? 500
  if (status >= 500) console.error(err.message)
  res.status(status).json({ error: { code: 'server_error', message: err.message } })
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})

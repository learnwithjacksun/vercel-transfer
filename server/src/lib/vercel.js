import axios from 'axios'

export function vercelClient(token) {
  return axios.create({
    baseURL: 'https://api.vercel.com',
    headers: { Authorization: `Bearer ${token}` },
  })
}

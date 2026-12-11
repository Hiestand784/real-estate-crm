import { Route, Routes } from 'react-router-dom'
import { useSession } from './hooks/useSession'
import { LoginForm } from './components/LoginForm'
import { MfaGate } from './components/MfaGate'
import { Layout } from './components/Layout'
import { NewTransactionPage } from './pages/NewTransactionPage'
import { DashboardPage } from './pages/DashboardPage'
import { EditTransactionPage } from './pages/EditTransactionPage'
import { ClosedDealsPage } from './pages/ClosedDealsPage'
import { TransactionPage } from './pages/TransactionPage'

function App() {
  const { session, loading } = useSession()

  if (loading) return <p>Loading…</p>
  if (!session) return <LoginForm />

  return (
    <MfaGate>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="transactions/new" element={<NewTransactionPage />} />
          <Route path="transactions/:id" element={<TransactionPage />} />
          <Route path="transactions/:id/edit" element={<EditTransactionPage />} />
          <Route path="closed" element={<ClosedDealsPage />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Route>
      </Routes>
    </MfaGate>
  )
}

export default App

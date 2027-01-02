import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import {Toaster} from 'react-hot-toast';
import LandingPage from './pages/LandingPage/LandingPage';
import SignUp from './pages/Auth/SignUp';
import Login from './pages/Auth/Login';
import ForgotPassword from './pages/Auth/ForgotPassword';
import ResetPassword from './pages/Auth/ResetPassword';
import GoogleCallback from './pages/Auth/GoogleCallback';
import ShareInvoicePage from './pages/Share/ShareInvoicePage';
import Privacy from './pages/Legal/Privacy';
import Terms from './pages/Legal/Terms';
import About from './pages/Legal/About';
import Contact from './pages/Legal/Contact';
import FeaturePage from './pages/Features/FeaturePage';
import Dashboard from './pages/Dashboard/Dashboard';
import AllInvoices from './pages/Invoices/AllInvoices';
import CreateInvoice from './pages/Invoices/CreateInvoice';
import InvoiceDetail from './pages/Invoices/InvoiceDetail';
import ProfilePage from './pages/Profile/ProfilePage';
import PricingPage from './pages/Pricing/PricingPage';
import BillingPage from './pages/Billing/BillingPage';
import ClientsPage from './pages/Clients/ClientsPage';
import ClientDetailPage from './pages/Clients/ClientDetailPage';
import RecurringPage from './pages/Recurring/RecurringPage';
import AdminPage from './pages/Admin/AdminPage';
import ProtectedRoute from './components/auth/ProtectedRoute'
import { AuthProvider } from './context/AuthContext';
import { PageMeta } from './hooks/usePageMeta';

export const AppRoutes = () => (
  <>
    <PageMeta />
    <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth/signup" element={<SignUp />} />
          <Route path="/auth/login" element={<Login />} />
          <Route path="/auth/forgot-password" element={<ForgotPassword />} />
          <Route path="/auth/reset-password" element={<ResetPassword />} />
          <Route path="/auth/google-callback" element={<GoogleCallback />} />
          <Route path="/share/:id/:token" element={<ShareInvoicePage />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/features/:slug" element={<FeaturePage />} />

          {/* Legacy auth URL redirects */}
          <Route path="/signup" element={<Navigate to="/auth/signup" replace />} />
          <Route path="/login" element={<Navigate to="/auth/login" replace />} />
          <Route path="/forgot-password" element={<Navigate to="/auth/forgot-password" replace />} />
          <Route path="/reset-password" element={<Navigate to="/auth/reset-password" replace />} />

          {/* Protected Routes */}
          <Route path="/" element={<ProtectedRoute />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="invoices" element={<AllInvoices />} />
            <Route path="invoices/new" element={<CreateInvoice />} />
            <Route path="invoices/edit/:invoiceId" element={<CreateInvoice />} />
            <Route path="invoices/:id" element={<InvoiceDetail />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="clients/:id" element={<ClientDetailPage />} />
            <Route path="recurring" element={<RecurringPage />} />
            <Route path="admin" element={<AdminPage />} />
          </Route>

          {/* Catch all Routes */}
          <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </>
);

const App = () => (
  <AuthProvider>
    <Router>
      <AppRoutes />
    </Router>
    <Toaster 
        toastOptions={{
          className: '',
          style: {
            fontSize: '13px',
            background: '#363636',
            color: '#fff',
          },
          position: 'top-right',
          duration: 5000,
          success: {
            duration: 3000,
            theme: {
              primary: 'green',
              secondary: 'black',
            },
          },
          error: {
            duration: 3000,
            theme: {
              primary: 'red',
              secondary: 'black',
            },
          },
        }}
      />
  </AuthProvider>
);

export default App

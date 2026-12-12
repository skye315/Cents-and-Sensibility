import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import PrivacyBanner from './components/PrivacyBanner';
import RequireRole from './components/RequireRole';
import Home from './pages/Home';
import Search from './pages/Search';
import StockDetail from './pages/StockDetail';
import WriteupDetail from './pages/WriteupDetail';
import WriteupEditor from './pages/WriteupEditor';
import Portfolio from './pages/Portfolio';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';
import './App.css';

function LegacyStockRedirect() {
  const { symbol } = useParams();
  return <Navigate to={`/details/${symbol}`} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/details/:symbol" element={<StockDetail />} />
            <Route path="/stocks/:symbol" element={<LegacyStockRedirect />} />
            <Route path="/writeups/new" element={<RequireRole role="Analyst"><WriteupEditor /></RequireRole>} />
            <Route path="/writeups/:id" element={<WriteupDetail />} />
            <Route path="/writeups/:id/edit" element={<RequireRole role="Analyst"><WriteupEditor /></RequireRole>} />
            <Route path="/portfolio" element={<RequireRole role="Investor"><Portfolio /></RequireRole>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/profile" element={<RequireRole><Profile /></RequireRole>} />
            <Route path="/profile/:userId" element={<Profile />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
        <PrivacyBanner />
      </BrowserRouter>
    </AuthProvider>
  );
}

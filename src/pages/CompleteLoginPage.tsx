import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Eye, EyeOff, Mail, Lock, Shield,
  Leaf, Users, TrendingUp, Package, BarChart3,
  ShoppingCart, Phone, Globe, CheckCircle
} from 'lucide-react';
import { useAuth } from '../system/AuthContext';
import { clearSession } from '../system/session-expiry';

type UserRole = 'farmer' | 'fpo' | 'buyer';

interface RoleContent {
  image: string;
  headline: string;
  description: string;
  features: Array<{ icon: React.ReactNode; title: string; description: string }>;
}

const roleContent: Record<UserRole, RoleContent> = {
  farmer: {
    image: '/farmer.jpj.jpg',
    headline: 'Better markets start at the farm.',
    description: 'Find buyers, understand market prices, and sell your produce with confidence.',
    features: [
      { icon: <Leaf className="w-4 h-4" />, title: 'Find Buyers', description: 'Connect with buyers looking for your produce.' },
      { icon: <TrendingUp className="w-4 h-4" />, title: 'Know Prices', description: 'Check current and expected prices.' },
      { icon: <Users className="w-4 h-4" />, title: 'Sell Directly', description: 'Reduce unnecessary intermediaries.' },
    ],
  },
  fpo: {
    image: '/fpo.png',
    headline: 'Bring farmers and buyers together.',
    description: 'Manage produce from your members and fulfill larger buyer orders.',
    features: [
      { icon: <Users className="w-4 h-4" />, title: 'Manage Members', description: 'Keep your farmer network organized.' },
      { icon: <Package className="w-4 h-4" />, title: 'Aggregate Produce', description: 'Collect produce from multiple farmers.' },
      { icon: <BarChart3 className="w-4 h-4" />, title: 'Fulfill Orders', description: 'Manage larger buyer requirements.' },
    ],
  },
  buyer: {
    image: '/buyer.png',
    headline: 'Find the produce you need.',
    description: 'Discover available crops, compare offers, and connect with farmers and FPOs.',
    features: [
      { icon: <Package className="w-4 h-4" />, title: 'Find Produce', description: 'Discover available crops.' },
      { icon: <BarChart3 className="w-4 h-4" />, title: 'Check Quantity', description: 'See available supply.' },
      { icon: <ShoppingCart className="w-4 h-4" />, title: 'Connect Directly', description: 'Work with farmers and FPOs.' },
    ],
  },
};

export const CompleteLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get('role') as UserRole) || 'farmer';
  
  const [role, setRole] = useState<UserRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [language, setLanguage] = useState('English');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [mobileNumber, setMobileNumber] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  const content = roleContent[role];

  // Sign in through AuthContext, not the raw api-client call.
  //
  // Calling apiLogin() directly wrote localStorage but left the in-memory
  // `user` in AuthContext untouched, and useSessionRole() prefers that
  // in-memory value over the persisted one. Signing in as a second account
  // without a full page reload therefore kept the FIRST account's role in
  // memory, so the role guard bounced the new user to "403 — Not your
  // section" on their own dashboard. Going through the context keeps the two
  // in sync.
  const { login: contextLogin } = useAuth();

  // Landing on the sign-in page means any stored session is absent or stale, so
  // start from a clean slate. Without this, a dead token left in localStorage
  // survived the login and every request after it kept 401ing.
  useEffect(() => { clearSession(); }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const user = await contextLogin(formData.email, formData.password);

      // Store user in localStorage for persistence
      localStorage.setItem('kn_user', JSON.stringify(user));
      localStorage.setItem('kn_role', String(user.role).toLowerCase());

      // Route on the role the SERVER returned, not the tab that was clicked.
      // The account's role is a property of the account; navigating on local
      // state could land a user on a dashboard their token gets 403 on.
      navigate(`/${String(user.role).toLowerCase()}/dashboard`);
    } catch (err: any) {
      alert(err.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
  };

  const handleSendOtp = async () => {
    if (!mobileNumber || mobileNumber.length < 10) return;
    
    setIsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setOtpSent(true);
    setIsLoading(false);
  };

  const handleVerifyOtp = async () => {
    const otpValue = otp.join('');
    if (otpValue.length !== 6) return;
    
    setIsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setShowOtpModal(false);
    navigate(`/${role}/dashboard`);
    setIsLoading(false);
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) return;
    
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    
    // Auto-focus next input
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };
  return (
    <div className="min-h-screen bg-[#f5f4f0] flex">
      {/* LEFT SIDE - Agricultural Image */}
      <motion.div
        key={role}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="hidden lg:flex lg:w-[45%] xl:w-[48%] relative overflow-hidden"
      >
        <img
          src={content.image}
          alt="Agricultural scene"
          className="absolute inset-0 w-full h-full object-cover"
        />
        
        {/* Dark gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#1a4a2e]/90 via-[#1a4a2e]/75 to-[#1a4a2e]/60" />

        {/* Top left leaf icon */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="absolute top-12 left-12 w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center"
        >
          <Leaf className="w-6 h-6 text-[#D7F45B]" strokeWidth={2} />
        </motion.div>

        {/* Main content */}
        <div className="relative z-10 flex flex-col justify-between p-12 text-white h-full">
          {/* Headline section */}
          <motion.div
            key={`headline-${role}`}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="mt-24 space-y-6"
          >
            <h1 className="text-4xl xl:text-5xl font-serif leading-tight max-w-md">
              {content.headline}
            </h1>
            <p className="text-lg text-white/80 max-w-sm leading-relaxed font-light">
              {content.description}
            </p>
          </motion.div>

          {/* Feature cards at bottom */}
          <motion.div
            key={`features-${role}`}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="grid grid-cols-3 gap-4"
          >
            {content.features.map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 + idx * 0.1, duration: 0.6 }}
                className="bg-white/10 backdrop-blur-md p-5 rounded-2xl border border-white/20"
              >
                <div className="w-10 h-10 rounded-full bg-[#D7F45B]/20 flex items-center justify-center mb-3">
                  <div className="text-[#D7F45B]">{feature.icon}</div>
                </div>
                <h3 className="text-sm font-semibold mb-2">{feature.title}</h3>
                <p className="text-xs text-white/70 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </motion.div>
      {/* RIGHT SIDE - Authentication Panel */}
      <motion.div
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.8 }}
        className="w-full lg:w-[55%] xl:w-[52%] bg-white flex flex-col relative"
      >
        {/* Language Selector */}
        <div className="absolute top-8 right-8 z-10">
          <div className="relative">
            <button
              onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-gray-50 text-sm text-gray-700 hover:bg-gray-100 transition-all border border-gray-200"
            >
              <Globe className="w-4 h-4" />
              <span>{language}</span>
              <motion.span 
                animate={{ rotate: showLanguageDropdown ? 180 : 0 }}
                className="text-xs transition-transform"
              >
                ▾
              </motion.span>
            </button>
            
            <AnimatePresence>
              {showLanguageDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-40 bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden z-50"
                >
                  {['English', 'Hindi', 'Marathi'].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setLanguage(lang);
                        setShowLanguageDropdown(false);
                      }}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 transition-colors flex items-center justify-between"
                    >
                      <span>{lang}</span>
                      {language === lang && <CheckCircle className="w-4 h-4 text-[#1a4a2e]" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Main content container */}
        <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 xl:px-20 py-12">
          
          {/* Logo & Branding */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mb-12"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-xl bg-[#1a4a2e] flex items-center justify-center shadow-md">
                <Leaf className="w-6 h-6 text-[#D7F45B]" strokeWidth={2} />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-[#1a4a2e]">KisanNexus</h2>
                <p className="text-xs text-gray-500 font-medium">Connecting Farms to Better Markets</p>
              </div>
            </div>
          </motion.div>
          {/* Role Selector */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="mb-8"
          >
            <div className="flex bg-gray-50 rounded-2xl p-1 border border-gray-200">
              {(['farmer', 'fpo', 'buyer'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => handleRoleChange(r)}
                  className={`flex-1 py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-300 ${
                    role === r
                      ? 'bg-[#D7F45B] text-[#1a4a2e] shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                >
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Welcome Text */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mb-8"
          >
            <h3 className="text-3xl font-bold text-gray-900 mb-2">Welcome back!</h3>
            <p className="text-gray-600">Sign in to continue.</p>
          </motion.div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-6">
            {/* Email Input */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="relative"
            >
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Mobile Number or Email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full h-14 pl-12 pr-4 rounded-xl border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-[#1a4a2e] focus:ring-2 focus:ring-[#1a4a2e]/20 transition-all outline-none"
                required
              />
            </motion.div>

            {/* Password Input */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6, duration: 0.6 }}
              className="relative"
            >
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full h-14 pl-12 pr-12 rounded-xl border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-[#1a4a2e] focus:ring-2 focus:ring-[#1a4a2e]/20 transition-all outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </motion.div>
            {/* Remember Me & Forgot Password */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7, duration: 0.6 }}
              className="flex items-center justify-between"
            >
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                  className="w-4 h-4 rounded border-2 border-gray-300 text-[#1a4a2e] focus:ring-[#1a4a2e] focus:ring-2"
                />
                <span className="text-sm text-gray-600">Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="text-sm text-[#1a4a2e] hover:text-[#2d6e44] font-medium transition-colors"
              >
                Forgot password?
              </button>
            </motion.div>

            {/* Sign In Button */}
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8, duration: 0.6 }}
              type="submit"
              disabled={isLoading}
              className="w-full h-14 bg-[#1a4a2e] text-white rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-[#2d6e44] hover:shadow-lg active:scale-[0.98] transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed group"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </motion.button>

            {/* Divider */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9, duration: 0.6 }}
              className="flex items-center gap-4 my-8"
            >
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-sm text-gray-500 font-medium">or</span>
              <div className="flex-1 h-px bg-gray-200" />
            </motion.div>
            {/* Alternative Login Methods */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.0, duration: 0.6 }}
              className="space-y-3"
            >
              <button
                type="button"
                className="w-full h-12 bg-white border-2 border-gray-200 rounded-xl text-gray-700 font-medium flex items-center justify-center gap-3 hover:border-gray-300 hover:bg-gray-50 transition-all"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Continue with Google
              </button>

              <button
                type="button"
                onClick={() => setShowOtpModal(true)}
                className="w-full h-12 bg-white border-2 border-gray-200 rounded-xl text-gray-700 font-medium flex items-center justify-center gap-3 hover:border-gray-300 hover:bg-gray-50 transition-all"
              >
                <Phone className="w-5 h-5 text-[#1a4a2e]" />
                Continue with Email OTP
              </button>
            </motion.div>

            {/* Demo Quick Login */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.05, duration: 0.6 }}
              className="mt-4"
            >
              <div className="text-xs text-gray-500 mb-2 text-center">Quick Demo Access</div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => { setFormData({ ...formData, email: 'samarth@kisanexus.com', password: 'password123' }); setRole('farmer'); }}
                  className="py-2 px-3 bg-green-50 border border-green-200 rounded-lg text-xs font-semibold text-green-700 hover:bg-green-100 transition-colors"
                >
                  🌾 Farmer
                </button>
                <button
                  type="button"
                  onClick={() => { setFormData({ ...formData, email: 'sahyadri@kisanexus.com', password: 'password123' }); setRole('fpo'); }}
                  className="py-2 px-3 bg-purple-50 border border-purple-200 rounded-lg text-xs font-semibold text-purple-700 hover:bg-purple-100 transition-colors"
                >
                  👥 FPO
                </button>
                <button
                  type="button"
                  onClick={() => { setFormData({ ...formData, email: 'rajesh@freshmart.com', password: 'password123' }); setRole('buyer'); }}
                  className="py-2 px-3 bg-blue-50 border border-blue-200 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                >
                  🛒 Buyer
                </button>
              </div>
            </motion.div>
          </form>

          {/* Register Link */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.1, duration: 0.6 }}
            className="text-center mt-8"
          >
            <span className="text-gray-600">Don't have an account? </span>
            <button
              type="button"
              onClick={() => navigate(`/register?role=${role}`)}
              className="text-[#1a4a2e] font-semibold hover:text-[#2d6e44] transition-colors"
            >
              Create account →
            </button>
          </motion.div>

          {/* Security Message */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 0.6 }}
            className="flex items-center justify-center gap-2 mt-8"
          >
            <Shield className="w-4 h-4 text-gray-400" />
            <p className="text-xs text-gray-500">Your data is secure with us</p>
          </motion.div>
        </div>
      </motion.div>
      {/* OTP Modal */}
      <AnimatePresence>
        {showOtpModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            onClick={() => setShowOtpModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-[#1a4a2e]/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Phone className="w-8 h-8 text-[#1a4a2e]" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">
                  {otpSent ? 'Enter OTP' : 'Continue with OTP'}
                </h3>
                <p className="text-gray-600">
                  {otpSent 
                    ? 'Enter the 6-digit code sent to your mobile'
                    : 'Enter your mobile number to receive OTP'
                  }
                </p>
              </div>
              
              {!otpSent ? (
                <div className="space-y-6">
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value="+91"
                      disabled
                      className="w-20 h-14 text-center rounded-xl border-2 border-gray-200 bg-gray-50 font-semibold"
                    />
                    <input
                      type="tel"
                      placeholder="Mobile Number"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="flex-1 h-14 px-4 rounded-xl border-2 border-gray-200 focus:border-[#1a4a2e] focus:ring-2 focus:ring-[#1a4a2e]/20 outline-none transition-all"
                      maxLength={10}
                    />
                  </div>
                  
                  <button 
                    onClick={handleSendOtp}
                    disabled={isLoading || mobileNumber.length < 10}
                    className="w-full h-14 bg-[#1a4a2e] text-white rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-[#2d6e44] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        Send OTP
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex gap-2 justify-center">
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        id={`otp-${index}`}
                        type="text"
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        className="w-12 h-14 text-center text-xl font-bold rounded-xl border-2 border-gray-200 focus:border-[#1a4a2e] focus:ring-2 focus:ring-[#1a4a2e]/20 outline-none transition-all"
                        maxLength={1}
                      />
                    ))}
                  </div>
                  
                  <button 
                    onClick={handleVerifyOtp}
                    disabled={isLoading || otp.join('').length !== 6}
                    className="w-full h-14 bg-[#1a4a2e] text-white rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-[#2d6e44] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        Verify & Sign In
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                  
                  <div className="text-center">
                    <span className="text-sm text-gray-500">Didn't receive code? </span>
                    <button 
                      onClick={() => {
                        setOtpSent(false);
                        setOtp(['', '', '', '', '', '']);
                      }}
                      className="text-sm text-[#1a4a2e] font-semibold hover:text-[#2d6e44] transition-colors"
                    >
                      Resend OTP
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

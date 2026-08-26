import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowRight, 
  Eye, 
  EyeOff, 
  Mail, 
  Lock, 
  Shield,
  Leaf,
  Users,
  TrendingUp,
  Package,
  BarChart3,
  ShoppingCart,
  Phone,
  Globe,
  CheckCircle
} from 'lucide-react';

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

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get('role') as UserRole) || 'farmer';
  
  const [role, setRole] = useState<UserRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [language, setLanguage] = useState('English');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  const content = roleContent[role];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setIsLoading(false);
    navigate(`/${role}/dashboard`);
  };

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
  };

  return (
    <div className="min-h-screen bg-[#F7F5ED] flex items-center justify-center p-5 sm:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-[1400px] h-[90vh] min-h-[700px] bg-white/70 backdrop-blur-xl rounded-[32px] shadow-[0_20px_80px_rgba(0,0,0,0.08)] overflow-hidden flex"
      >
        {/* LEFT SIDE - Agricultural Image */}
        <motion.div
          key={role}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2 }}
          className="hidden lg:flex lg:w-[48%] relative overflow-hidden rounded-l-[32px]"
        >
          <img
            src={content.image}
            alt="Agricultural scene"
            className="absolute inset-0 w-full h-full object-cover"
          />
          
          {/* Dark gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#234D2C]/85 via-[#234D2C]/70 to-[#234D2C]/60" />

          {/* Content */}
          <div className="relative z-10 flex flex-col justify-between p-12 text-white">
            {/* Small leaf icon */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Leaf className="w-10 h-10 text-[#D7F45B]" strokeWidth={1.5} />
            </motion.div>

            {/* Main headline */}
            <motion.div
              key={`headline-${role}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-4"
            >
              <h1 className="text-5xl font-serif leading-tight">
                {content.headline}
              </h1>
              <p className="text-lg text-white/80 max-w-md leading-relaxed">
                {content.description}
              </p>
            </motion.div>

            {/* Feature cards */}
            <motion.div
              key={`features-${role}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.6 }}
              className="grid grid-cols-3 gap-3"
            >
              {content.features.map((feature, idx) => (
                <div
                  key={idx}
                  className="glass-panel-dark p-4 rounded-[18px] border border-white/20"
                >
                  <div className="text-[#D7F45B] mb-2">{feature.icon}</div>
                  <h3 className="text-sm font-semibold mb-1">{feature.title}</h3>
                  <p className="text-xs text-white/70 leading-relaxed">{feature.description}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </motion.div>

        {/* RIGHT SIDE - Authentication Panel */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
          className="w-full lg:w-[52%] flex flex-col p-8 sm:p-12 overflow-y-auto"
        >
          {/* Language Selector */}
          <div className="flex justify-end mb-8">
            <div className="relative">
              <button
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 border border-[rgba(30,50,30,0.12)] text-sm text-[#1C251D] hover:bg-white/80 transition-all"
              >
                <Globe className="w-4 h-4" />
                <span>{language}</span>
                <span className="text-xs">▾</span>
              </button>
              
              {showLanguageDropdown && (
                <div className="absolute right-0 mt-2 w-40 bg-white rounded-xl shadow-lg border border-[rgba(30,50,30,0.12)] overflow-hidden z-50">
                  {['English', 'Hindi', 'Marathi'].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setLanguage(lang);
                        setShowLanguageDropdown(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-[#F7F5ED] transition-colors"
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Logo & Branding */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-8"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 rounded-2xl bg-[#234D2C] flex items-center justify-center">
                <Leaf className="w-6 h-6 text-[#D7F45B]" strokeWidth={2} />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-[#234D2C]">KisanNexus</h2>
                <p className="text-xs text-[#6F756D]">Connecting Farms to Better Markets</p>
              </div>
            </div>
          </motion.div>

          {/* Role Selector */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mb-8"
          >
            <div className="flex gap-2 p-1.5 bg-[rgba(247,245,237,0.8)] rounded-full border border-[rgba(30,50,30,0.08)]">
              {(['farmer', 'fpo', 'buyer'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => handleRoleChange(r)}
                  className={`flex-1 py-2.5 px-4 rounded-full text-sm font-medium transition-all duration-300 ${
                    role === r
                      ? 'bg-[#D7F45B] text-[#234D2C] shadow-sm'
                      : 'text-[#6F756D] hover:text-[#234D2C]'
                  }`}
                >
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Welcome Text */}
          <motion.div
            key={`welcome-${role}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="mb-8"
          >
            <h3 className="text-3xl font-bold text-[#1C251D] mb-2">Welcome back!</h3>
            <p className="text-[#6F756D]">Sign in to continue.</p>
          </motion.div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-5">
            {/* Email Input */}
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6F756D]" />
              <input
                type="text"
                placeholder="Mobile Number or Email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full h-14 pl-12 pr-4 rounded-[14px] border border-[rgba(30,50,30,0.15)] bg-white/45 text-[#1C251D] placeholder:text-[#6F756D] focus:border-[#234D2C] focus:ring-2 focus:ring-[#234D2C]/20 focus:bg-white/70 transition-all outline-none"
                required
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6F756D]" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full h-14 pl-12 pr-12 rounded-[14px] border border-[rgba(30,50,30,0.15)] bg-white/45 text-[#1C251D] placeholder:text-[#6F756D] focus:border-[#234D2C] focus:ring-2 focus:ring-[#234D2C]/20 focus:bg-white/70 transition-all outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6F756D] hover:text-[#234D2C] transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                  className="w-4 h-4 rounded border-[rgba(30,50,30,0.15)] text-[#234D2C] focus:ring-[#234D2C]"
                />
                <span className="text-sm text-[#6F756D]">Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="text-sm text-[#234D2C] hover:text-[#4F7F3A] font-medium transition-colors"
              >
                Forgot password?
              </button>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-14 bg-[#234D2C] text-white rounded-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-[#4F7F3A] hover:-translate-y-0.5 hover:shadow-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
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
            </button>

            {/* Divider */}
            <div className="flex items-center gap-4">
              <div className="flex-1 h-px bg-[rgba(30,50,30,0.12)]" />
              <span className="text-sm text-[#6F756D]">or</span>
              <div className="flex-1 h-px bg-[rgba(30,50,30,0.12)]" />
            </div>

            {/* Alternative Login Methods */}
            <div className="space-y-3">
              <button
                type="button"
                className="w-full h-12 bg-white border border-[rgba(30,50,30,0.15)] rounded-[14px] text-[#1C251D] font-medium flex items-center justify-center gap-2 hover:bg-[#F7F5ED] transition-all"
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
                className="w-full h-12 bg-white border border-[rgba(30,50,30,0.15)] rounded-[14px] text-[#1C251D] font-medium flex items-center justify-center gap-2 hover:bg-[#F7F5ED] transition-all"
              >
                <Phone className="w-5 h-5" />
                Continue with OTP
              </button>
            </div>

            {/* Register Link */}
            <div className="text-center pt-4">
              <span className="text-[#6F756D]">Don't have an account? </span>
              <button
                type="button"
                onClick={() => navigate(`/register?role=${role}`)}
                className="text-[#234D2C] font-semibold hover:text-[#4F7F3A] transition-colors"
              >
                Create account →
              </button>
            </div>

            {/* Security Message */}
            <div className="flex items-center justify-center gap-2 pt-6">
              <Shield className="w-4 h-4 text-[#6F756D]" />
              <p className="text-xs text-[#6F756D]">Your information is protected.</p>
            </div>
          </form>
        </motion.div>
      </motion.div>

      {/* OTP Modal */}
      <AnimatePresence>
        {showOtpModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            onClick={() => setShowOtpModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-8 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-2xl font-bold text-[#234D2C] mb-4">Continue with OTP</h3>
              <p className="text-[#6F756D] mb-6">Enter your mobile number to receive a one-time password.</p>
              
              <div className="space-y-4">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value="+91"
                    disabled
                    className="w-16 h-14 text-center rounded-xl border border-[rgba(30,50,30,0.15)] bg-[#F7F5ED]"
                  />
                  <input
                    type="tel"
                    placeholder="Mobile Number"
                    className="flex-1 h-14 px-4 rounded-xl border border-[rgba(30,50,30,0.15)] bg-white/45 focus:border-[#234D2C] focus:ring-2 focus:ring-[#234D2C]/20 outline-none transition-all"
                  />
                </div>
                
                <button className="w-full h-14 bg-[#234D2C] text-white rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-[#4F7F3A] transition-all">
                  Send OTP
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

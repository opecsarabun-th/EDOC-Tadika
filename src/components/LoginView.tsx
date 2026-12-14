import React, { useState } from 'react';
import { KeyRound, Lock, Mail, ShieldCheck, User, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { Button, Input } from './ui/Primitives';
import { OPEC_LOGO_URL, SystemWatermark } from './ui/SystemWatermark';
import { resolveAssetUrl } from '../lib/utils';

export function LoginView() {
  const { bootstrap, loginWithGoogle, loginWithCredentials, claimInitialAdmin } = useAuth();
  const [mode, setMode] = useState<'login' | 'claim'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const systemName = bootstrap?.settings?.systemName || 'E-TADIKA';
  const systemSubtitle =
    bootstrap?.settings?.systemSubtitle ||
    'ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)';
  const agencyName =
    bootstrap?.settings?.agencyName || 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้';
  const logoUrl = resolveAssetUrl(bootstrap?.settings?.logoUrl, OPEC_LOGO_URL);

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    try {
      await loginWithGoogle();
      showAlert.toastSuccess('เข้าสู่ระบบด้วยบัญชี Google สำเร็จ');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้';
      showAlert.error('เข้าสู่ระบบไม่สำเร็จ', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      showAlert.warning('ข้อมูลไม่ครบถ้วน', 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithCredentials(username.trim(), password);
      showAlert.toastSuccess('เข้าสู่ระบบสำเร็จ', 'ยินดีต้อนรับเข้าสู่ระบบสารสนเทศ E-TADIKA');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง';
      showAlert.error('เข้าสู่ระบบไม่สำเร็จ', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 3 || password.length < 6) {
      showAlert.warning(
        'รูปแบบข้อมูลไม่ถูกต้อง',
        'ชื่อผู้ใช้งานต้องมีอย่างน้อย 3 ตัวอักษร และรหัสผ่านอย่างน้อย 6 ตัวอักษร'
      );
      return;
    }
    setSubmitting(true);
    try {
      await claimInitialAdmin({
        username: username.trim(),
        password,
        fullName: claimName.trim() || 'ผู้ดูแลระบบหลัก (Super Admin)',
        email: claimEmail.trim() || `${username.trim()}@etadika.local`,
      });
      showAlert.success('ตั้งค่าบัญชีสำเร็จ', 'สร้างบัญชีผู้ดูแลระบบหลักและเข้าสู่ระบบเรียบร้อยแล้ว');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถตั้งค่าบัญชีผู้ดูแลระบบได้';
      showAlert.error('ตั้งค่าบัญชีไม่สำเร็จ', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const canClaimAdmin = bootstrap ? !bootstrap.hasPasswordAdmin : false;

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-emerald-50 via-sky-50 to-amber-50 flex items-center justify-center p-3 sm:p-4 lg:p-8">
      <SystemWatermark variant="ambient" />
      <div className="relative z-10 w-full max-w-5xl rounded-2xl sm:rounded-3xl border border-emerald-200/80 bg-white/95 backdrop-blur-md shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Visual & Institutional Identity Panel */}
        <div className="lg:col-span-6 relative min-h-[185px] sm:min-h-[260px] lg:min-h-[600px] bg-emerald-950 flex flex-col justify-between p-5 sm:p-8 text-white overflow-hidden">
          <img
            src="./src/assets/images/etadika_hero_banner_1796801019513.jpg"
            alt="ศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/75 to-emerald-900/45" />
          <SystemWatermark variant="emblem" tone="white" icon={ShieldCheck} className="-right-6 -bottom-6 h-32 w-32 sm:h-44 sm:w-44" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-full bg-white p-1 shadow-md ring-2 ring-amber-300/70 shrink-0 overflow-hidden flex items-center justify-center">
              <img
                src={OPEC_LOGO_URL}
                alt="ตราสัญลักษณ์สำนักงานคณะกรรมการส่งเสริมการศึกษาเอกชน (สช.)"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                {systemName}
              </span>
              <p className="text-[11px] sm:text-xs text-emerald-100/95 truncate">{agencyName}</p>
            </div>
          </div>

          <div className="relative z-10 mt-6 sm:mt-12">
            <h1 className="font-display fluid-h1 font-bold leading-snug text-white text-balance">
              {systemSubtitle}
            </h1>
            <p className="hidden sm:block mt-3 text-sm leading-relaxed text-emerald-100/90">
              ศูนย์กลางบริหารจัดการทะเบียนศูนย์ตาดีกา งานสารบรรณอิเล็กทรอนิกส์ ข่าวประชาสัมพันธ์ โครงการพัฒนาผู้เรียน และรายงานสถิติแบบรวมศูนย์
            </p>
            <div className="mt-3 sm:mt-6 pt-3 sm:pt-5 border-t border-white/15 hidden sm:flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-emerald-100/85">
              <span>สำนักงานคณะกรรมการส่งเสริมการศึกษาเอกชน (สช.)</span>
              <span aria-hidden="true">·</span>
              <span>คลังเอกสารดิจิทัล</span>
              <span aria-hidden="true">·</span>
              <span>รายงานสถิติ Excel / PDF</span>
            </div>
          </div>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="lg:col-span-6 relative p-5 sm:p-8 lg:p-10 flex flex-col justify-center overflow-hidden">
          <SystemWatermark variant="emblem" tone="emerald" icon={Lock} className="-right-8 -bottom-8 opacity-75" />
          <div className="relative z-10 max-w-md w-full mx-auto">
            <div className="mb-5 sm:mb-6 flex items-center gap-3">
              <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-white border border-amber-200 p-1 shadow-xs shrink-0 flex items-center justify-center">
                <img
                  src={logoUrl}
                  alt="โลโก้ สช."
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h2 className="font-display fluid-h2 font-bold text-slate-900">
                  เข้าสู่ระบบผู้ใช้งาน
                </h2>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500">
                  ยืนยันตัวตนด้วยบัญชี Google หรือชื่อผู้ใช้งานที่ได้รับมอบหมาย
                </p>
              </div>
            </div>

            {canClaimAdmin && (
              <div className="mb-6 flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เข้าสู่ระบบปกติ
                </button>
                <button
                  type="button"
                  onClick={() => setMode('claim')}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'claim'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ตั้งค่า Super Admin แรกเริ่ม
                </button>
              </div>
            )}

            {mode === 'login' ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGoogleSignIn}
                  disabled={submitting}
                  className="w-full h-11 text-sm font-medium border-slate-300 hover:bg-slate-50"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  เข้าสู่ระบบด้วย Google
                </Button>

                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-slate-400">
                      หรือเข้าสู่ระบบด้วยชื่อผู้ใช้งาน
                    </span>
                  </div>
                </div>

                <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      ชื่อผู้ใช้งาน หรือ อีเมล
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="เช่น admin_tadika01 หรืออีเมล"
                        className="pl-9"
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      รหัสผ่าน
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านของคุณ"
                        className="pl-9"
                        autoComplete="current-password"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={submitting}
                    className="w-full h-11"
                  >
                    {submitting ? 'กำลังตรวจสอบข้อมูล...' : 'เข้าสู่ระบบ'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              </>
            ) : (
              <form onSubmit={handleClaimSubmit} className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-emerald-900">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span>กำหนดบัญชีผู้ดูแลระบบสูงสุด (ใช้ได้ครั้งเดียว)</span>
                  </div>
                  เมื่อตั้งค่าเสร็จสิ้น ระบบจะล็อกหน้าต่างนี้โดยอัตโนมัติ และสามารถเพิ่มผู้ใช้งานศูนย์หรือหน่วยงานเพิ่มเติมได้จากเมนูจัดการผู้ใช้งาน
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    ชื่อ-นามสกุล
                  </label>
                  <Input
                    type="text"
                    value={claimName}
                    onChange={(e) => setClaimName(e.target.value)}
                    placeholder="เช่น นายอับดุลเลาะ ผู้ดูแลระบบ"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    อีเมล
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="email"
                      value={claimEmail}
                      onChange={(e) => setClaimEmail(e.target.value)}
                      placeholder="admin@etadika.org"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    ชื่อผู้ใช้งาน (Username)
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="อย่างน้อย 3 ตัวอักษร"
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    รหัสผ่าน
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                  className="w-full h-11"
                >
                  {submitting ? 'กำลังสร้างบัญชี...' : 'สร้างบัญชี Super Admin และเข้าสู่ระบบ'}
                </Button>
              </form>
            )}

            <p className="mt-8 text-center text-xs text-slate-400">
              ปีการศึกษา {bootstrap?.settings?.academicYear || '2569'} · ระบบสารสนเทศ E-TADIKA
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

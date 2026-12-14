import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, Mail, Phone } from 'lucide-react';
import { AuthUser } from '../../types';
import { SecureContactVerificationModal } from './SecureContactVerificationModal';
import { isPaidMemberUser } from '../../services/freeLeadService';

interface Props {
  currentUser: AuthUser | null;
  onOpenUpgradeModal: () => void;
  children: React.ReactNode;
  isMasked?: boolean;
  resourceTitle?: string;
  className?: string;
  compact?: boolean;
  paidMembersOnly?: boolean;
}

export const PremiumContactGate: React.FC<Props> = ({
  currentUser,
  onOpenUpgradeModal,
  children,
  isMasked = true,
  resourceTitle = 'Direct Procurement Desk Contact',
  className = '',
  compact = false,
  paidMembersOnly = true,
}) => {
  const [isVerifiedLocally, setIsVerifiedLocally] = useState<boolean>(false);
  const [showVerificationModal, setShowVerificationModal] = useState<boolean>(false);

  const isPaidMemberOrAdmin = isPaidMemberUser(currentUser);

  const handleVerifiedSuccess = () => {
    setIsVerifiedLocally(true);
  };

  // Only unlock if the viewer is a verified paid member/admin, OR if not restricted to paid members and already verified
  const isUnlocked = isPaidMemberOrAdmin || (!paidMembersOnly && (!isMasked || isVerifiedLocally));

  if (isUnlocked) {
    return (
      <div className={`space-y-2 ${className}`}>
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isPaidMemberOrAdmin ? 'Paid Member Clearance: Direct Contact Unlocked' : 'Verified Business Clearance: Direct Contact Unlocked'}
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider bg-emerald-200/60 px-1.5 py-0.5 rounded text-emerald-950 font-black shrink-0">
            Active
          </span>
        </div>
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs min-w-0">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="truncate">{resourceTitle || 'Direct Procurement Desk Contact'}</span>
        </div>
      </div>

      {/* Masked Contact Details Preview */}
      <div className="space-y-1.5 py-1 text-xs text-slate-400 font-mono select-none">
        <div className="flex items-center gap-2">
          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>••••••••••••@••••••••.com</span>
        </div>
        <div className="flex items-center gap-2">
          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>+••••••••••••••</span>
        </div>
      </div>

      {/* Interactive Verification Modal Prompt for non-paid-restricted resources */}
      {!paidMembersOnly && (
        <SecureContactVerificationModal
          isOpen={showVerificationModal}
          onClose={() => setShowVerificationModal(false)}
          currentUser={currentUser}
          resourceTitle={resourceTitle}
          onVerified={handleVerifiedSuccess}
        />
      )}
    </div>
  );
};


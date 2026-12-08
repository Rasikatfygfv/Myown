import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';

export function RiskClassificationText({
  classification,
}: {
  classification: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' | string;
}) {
  if (classification === 'HIGH_RISK') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        High Risk
      </span>
    );
  }
  if (classification === 'MEDIUM_RISK') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Medium Risk
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Low Risk
    </span>
  );
}

export function VerificationStatusText({ status }: { status: string }) {
  if (status === 'VERIFIED' || status === 'VERIFIED_SCAM') {
    const isScam = status === 'VERIFIED_SCAM';
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
          isScam ? 'text-red-700' : 'text-emerald-700'
        }`}
      >
        {isScam ? (
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        {isScam ? 'Verified Scam' : 'Verified'}
      </span>
    );
  }
  if (status === 'FLAGGED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Flagged
      </span>
    );
  }
  if (status === 'UNDER_REVIEW' || status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {status === 'UNDER_REVIEW' ? 'Under Review' : 'Pending'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      {status.replace(/_/g, ' ')}
    </span>
  );
}

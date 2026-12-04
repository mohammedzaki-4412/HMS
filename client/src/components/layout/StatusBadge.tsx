import type { AdmissionStatus, ConsentStatus, TransferStatus } from '../../types/hms';

const ADMISSION_STYLES: Record<AdmissionStatus, { label: string; classes: string }> = {
  admitted: {
    label: 'Admitted',
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  under_observation: {
    label: 'Under Observation',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  ready_for_discharge: {
    label: 'Ready for discharge',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  discharged: {
    label: 'Discharged',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-slate-100 text-slate-500 border-slate-200',
  },
};

export function AdmissionStatusBadge({ status }: { status: AdmissionStatus }) {
  const cfg = ADMISSION_STYLES[status] || ADMISSION_STYLES.admitted;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}

export function TransferStatusBadge({ status }: { status?: TransferStatus | null }) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
        Draft
      </span>
    );
  }

  const map: Record<TransferStatus, { label: string; classes: string }> = {
    succeeded: {
      label: 'Successfully transferred',
      classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    failed: {
      label: 'Transfer failed',
      classes: 'bg-rose-50 text-rose-800 border-rose-200',
    },
    pending: {
      label: 'Pending transfer',
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
    },
  };

  const cfg = map[status];
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}

export function DischargeWorkflowStatusBadge({
  admissionStatus,
  transferStatus,
}: {
  admissionStatus: AdmissionStatus;
  transferStatus?: TransferStatus | null;
}) {
  if (transferStatus === 'succeeded') {
    return <TransferStatusBadge status="succeeded" />;
  }
  if (transferStatus === 'failed') {
    return <TransferStatusBadge status="failed" />;
  }
  if (transferStatus === 'pending') {
    return <TransferStatusBadge status="pending" />;
  }
  if (admissionStatus === 'ready_for_discharge') {
    return (
      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
        Ready for discharge
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
      Draft
    </span>
  );
}

export function ConsentStatusBadge({ status }: { status?: ConsentStatus | null }) {
  const val = status || 'pending';
  const map: Record<ConsentStatus, { label: string; classes: string }> = {
    granted: {
      label: 'Granted',
      classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    pending: {
      label: 'Pending',
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    denied: {
      label: 'Denied',
      classes: 'bg-rose-50 text-rose-800 border-rose-200',
    },
    revoked: {
      label: 'Revoked',
      classes: 'bg-rose-50 text-rose-800 border-rose-200',
    },
  };

  const cfg = map[val];
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${cfg.classes}`}
    >
      Consent: {cfg.label}
    </span>
  );
}

export function LabStatusBadge({
  status,
}: {
  status: 'normal' | 'abnormal' | 'critical' | 'pending';
}) {
  const map = {
    normal: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    abnormal: 'bg-amber-50 text-amber-800 border-amber-200',
    critical: 'bg-rose-50 text-rose-800 border-rose-200',
    pending: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium capitalize ${map[status]}`}
    >
      {status}
    </span>
  );
}

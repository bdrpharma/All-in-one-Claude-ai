export type SampleStatus = 'pending' | 'approved' | 'rejected' | 'delivered';

export type SampleRequest = {
  id: string;
  medicineName: string;
  brandName: string;
  quantity: number;
  remarks: string;
  status: SampleStatus;
  // Timeline dates (ISO). null = that step has not happened yet.
  requestedAt: string;
  approvedAt: string | null;
  assignedAt: string | null;
  deliveredAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  /** True for the built-in example requests (shown with an "Example" tag). */
  isExample?: boolean;
};

export type NewSampleRequest = Pick<SampleRequest, 'medicineName' | 'brandName' | 'quantity' | 'remarks'>;

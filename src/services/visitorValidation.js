export const LIMITS = {
  visitorName: 100,
  companyName: 150,
  email: 254,
  remarks: 500,
};

const MOBILE_REGEX = /^\+?[0-9]{10,15}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toTime(value) {
  if (!value) return NaN;
  return new Date(value).getTime();
}

/**
 * Client-side validation. Returns a map of field -> message (empty when valid).
 * The API stays the authority; this only gives fast feedback.
 * `originalDate` (edit only): the stored visit date; the future rule is skipped while it is unchanged.
 */
export function validateVisitor(values, { isEdit = false, originalDate = null, now = new Date() } = {}) {
  const errors = {};
  const name = (values.visitorName || '').trim();
  const company = (values.companyName || '').trim();
  const mobile = (values.mobileNumber || '').trim();
  const email = (values.email || '').trim();
  const remarks = values.remarks || '';

  if (!name) errors.visitorName = 'Visitor name is required.';
  else if (name.length > LIMITS.visitorName) errors.visitorName = `Visitor name must be at most ${LIMITS.visitorName} characters.`;

  if (!company) errors.companyName = 'Company name is required.';
  else if (company.length > LIMITS.companyName) errors.companyName = `Company name must be at most ${LIMITS.companyName} characters.`;

  if (!mobile) errors.mobileNumber = 'Mobile number is required.';
  else if (!MOBILE_REGEX.test(mobile)) errors.mobileNumber = 'Enter a valid mobile number (10 to 15 digits, optional leading +).';

  if (!email) errors.email = 'Email address is required.';
  else if (email.length > LIMITS.email) errors.email = `Email address must be at most ${LIMITS.email} characters.`;
  else if (!EMAIL_REGEX.test(email)) errors.email = 'Enter a valid email address.';

  const visitTime = toTime(values.visitDateTime);
  if (!values.visitDateTime) {
    errors.visitDateTime = 'Visit date and time is required.';
  } else if (Number.isNaN(visitTime)) {
    errors.visitDateTime = 'Enter a valid visit date and time.';
  } else {
    const unchanged = isEdit && originalDate && toTime(originalDate) === visitTime;
    if (!unchanged && visitTime <= now.getTime()) errors.visitDateTime = 'Visit date must be in the future.';
  }

  if (!values.hostId) errors.hostId = 'Select a host.';
  if (!values.purposeId) errors.purposeId = 'Select a purpose of visit.';

  if (remarks.length > LIMITS.remarks) errors.remarks = `Remarks must be at most ${LIMITS.remarks} characters.`;

  if (isEdit && !['Scheduled', 'Completed', 'Cancelled'].includes(values.status)) {
    errors.status = 'Select a valid status.';
  }

  return errors;
}

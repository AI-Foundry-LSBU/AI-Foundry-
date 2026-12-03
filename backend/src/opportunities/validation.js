import { listSortOrders } from './queries.js';

const requiredTextLimits = {
  title: 150,
  department: 100,
  problemDescription: 2000,
  proposedImprovement: 2000
};

function readText(input, key, maxLength, fields, required = false) {
  if (input[key] === undefined && !required) return undefined;
  if (typeof input[key] !== 'string') {
    fields[key] = 'Enter a text value.';
    return undefined;
  }

  const value = input[key].trim();
  if (required && !value) fields[key] = 'This field is required.';
  else if (value.includes('\0')) fields[key] = 'Remove the null character.';
  else if (maxLength && [...value].length > maxLength) {
    fields[key] = `Use no more than ${maxLength} characters.`;
  }
  return value || undefined;
}

export function validateSubmission(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { fields: { body: 'Send a JSON object.' } };
  }

  const fields = {};
  const data = {};
  for (const [key, maxLength] of Object.entries(requiredTextLimits)) {
    data[key] = readText(input, key, maxLength, fields, true);
  }

  data.expectedBenefits = readText(input, 'expectedBenefits', 500, fields);
  Object.assign(data, readStatedSavings(input, fields));
  data.source = input.source === undefined ? 'staff_submission' : input.source;

  if (!['staff_submission', 'hackathon'].includes(data.source)) {
    fields.source = 'Choose staff_submission or hackathon.';
  }

  if (input.hackathonName !== undefined && data.source !== 'hackathon') {
    fields.hackathonName = 'This field is only available for hackathon submissions.';
  } else {
    data.hackathonName = readText(input, 'hackathonName', undefined, fields);
  }

  return { data, fields };
}

function readAmount(input, key, fields) {
  const value = input[key];
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1_000_000_000) {
    fields[key] = 'Enter a number that is zero or greater.';
    return null;
  }
  return Math.round(value * 100) / 100;
}

function readWholeAmount(input, key, fields) {
  const value = readAmount(input, key, fields);
  if (fields[key] || value === null || value === 0 || value >= 1) return value;
  fields[key] = 'Enter 0, or a number that is at least 1.';
  return null;
}

export function readStatedSavings(input, fields) {
  return {
    hoursPerMonth: readWholeAmount(input, 'hoursPerMonth', fields),
    casesPerMonth: readAmount(input, 'casesPerMonth', fields),
    savingsPerYear: readWholeAmount(input, 'savingsPerYear', fields)
  };
}

function pageInteger(value, defaultValue) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return NaN;
  return Number(value);
}

export function validateListQuery(query) {
  const page = pageInteger(query.page, 1);
  const pageSize = pageInteger(query.pageSize, 20);
  const sort = query.sort === undefined ? '-submittedAt' : query.sort;
  const offset = (page - 1) * pageSize;
  const fields = {};

  if (!Number.isSafeInteger(page) || page < 1) fields.page = 'Use a positive integer.';
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    fields.pageSize = 'Use an integer from 1 to 100.';
  }
  if (!fields.page && !fields.pageSize && !Number.isSafeInteger(offset)) {
    fields.page = 'This page is too large.';
  }
  if (!listSortOrders.has(sort)) {
    fields.sort = 'Choose submittedAt, -submittedAt, priority or -priority.';
  }

  return { data: { page, pageSize, sort, offset }, fields };
}

const statuses = ['submitted', 'in_assessment', 'approved', 'rejected', 'in_progress', 'completed'];
const priorities = ['high', 'medium', 'low'];
const categories = ['automation', 'ai_assistant', 'reporting', 'process_improvement', 'other'];

function validateChoice(value, field, options, fields, required = false) {
  if ((value !== undefined || required) && !options.includes(value)) {
    fields[field] = `Choose one of: ${options.join(', ')}.`;
  }
}

export function validateOpportunityFilters(query) {
  const { data, fields } = validateListQuery(query);
  validateChoice(query.status, 'status', statuses, fields);
  validateChoice(query.priority, 'priority', priorities, fields);
  validateChoice(query.category, 'category', categories, fields);
  const department = readText(query, 'department', 100, fields, query.department !== undefined);
  return { data: { ...data, status: query.status, priority: query.priority, category: query.category, department }, fields };
}

const assessmentScores = ['strategicAlignment', 'benefitPotential', 'complexity', 'resourceRequirements', 'speedToValue'];

export function validatePriorityChange(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { fields: { body: 'Send a JSON object.' } };
  }
  const fields = {};
  if (Object.keys(input).some((key) => key !== 'priority')) fields.body = 'Only priority may be supplied.';
  validateChoice(input.priority, 'priority', priorities, fields, true);
  return { data: { priority: input.priority }, fields };
}

export function validateAssessment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { fields: { body: 'Send a JSON object.' } };
  }

  const fields = {};
  for (const field of assessmentScores) {
    const score = input[field];
    if (!Number.isInteger(score) || score < 1 || score > 5) fields[field] = 'Use an integer from 1 to 5.';
  }
  validateChoice(input.priority, 'priority', priorities, fields, true);
  validateChoice(input.category, 'category', categories, fields);
  const notes = readText(input, 'notes', 2000, fields);
  return { data: { ...input, notes }, fields };
}

export function validateDecision(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { fields: { body: 'Send a JSON object.' } };
  }

  const fields = {};
  const { decision } = input;
  validateChoice(decision, 'decision', ['approved', 'rejected'], fields, true);
  const reason = readText(input, 'reason', 2000, fields, decision === 'rejected');
  return { data: { decision, reason }, fields };
}

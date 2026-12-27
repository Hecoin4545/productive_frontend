import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePlan, evaluateDueReminder } from '../src/utils/planReminders.js';

const plan = {
  _id: 'team', category: 'hackathon', startDate: '2027-01-12', endDate: '2027-01-15',
  timeZone: 'Asia/Kolkata',
  schedule: [{ _id: 'deck', title: 'Round 1 PPT', type: 'submission',
    date: '2027-01-01', startTime: '09:00', endDate: '2027-01-04', endTime: '12:00' }]
};
function check(time, input = plan, local = {}) {
  const now = new Date(time);
  return evaluateDueReminder(input, analyzePlan(input, now), local, now);
}

test('multi-day round uses the end time in the event time zone, before the event starts', () => {
  const first = check('2027-01-01T06:30Z');
  assert.match(first.headline, /Not submitted.*3 days/);
  assert.match(first.detail, /Round 1 PPT/);
  const local = { notifiedMilestones: [first.milestoneKey] };
  assert.notEqual(check('2027-01-01T06:31Z', plan, local).milestoneKey, first.milestoneKey);
  assert.match(check('2027-01-03T06:30Z', plan, local).headline, /1 day/);
  assert.match(check('2027-01-04T05:30Z', plan, local).headline, /1h/);
});

test('completed, paused and snoozed rounds cannot trigger deadline reminders', () => {
  const at = '2027-01-01T06:30Z';
  for (const change of [
    { status: 'archived' }, { reminderConfig: { enabled: false } },
    { reminderConfig: { snoozedUntil: '2027-01-01T06:45Z' } },
    { schedule: [{ ...plan.schedule[0], completed: true }] }
  ]) assert.equal(check(at, { ...plan, ...change }).shouldNotify, false);
});

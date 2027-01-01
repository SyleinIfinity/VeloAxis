import test from "node:test";
import assert from "node:assert/strict";
import {
  staffTransitions, issueNext, sameIssueRevision, releaseTransitions, canPublishRelease,
  retryEligibility, integerValue, vietnamDateTime, vietnamInput, nextDate, reportRange,
  safeAuditChanges,
} from "../apps/backoffice/src/features/admin/operations/operationsPolicy.ts";

test("staff transitions: invited cannot suspend or activate manually, revoked terminal", () => {
  assert.deepEqual(staffTransitions("INVITED"), ["REVOKED"]);
  assert.deepEqual(staffTransitions("ACTIVE"), ["SUSPENDED", "REVOKED"]);
  assert.deepEqual(staffTransitions("SUSPENDED"), ["ACTIVE", "REVOKED"]);
  assert.deepEqual(staffTransitions("REVOKED"), []);
});

test("issue moves forward, closed has no action", () => {
  assert.equal(issueNext("OPEN"), "IN_REVIEW");
  assert.equal(issueNext("IN_REVIEW"), "RESOLVED");
  assert.equal(issueNext("RESOLVED"), "CLOSED");
  assert.equal(issueNext("CLOSED"), undefined);
});

test("issue stale read detects changes without assuming a version", () => {
  const old = { status: "IN_REVIEW", resolution: "Received", handled_by: "first", closed_at: null };
  assert.equal(sameIssueRevision(old, {...old}), true);
  for (const change of [{ status: "RESOLVED" }, { resolution: "New" }, { handled_by: "other" }, { closed_at: "2026-12-31" }]) {
    assert.equal(sameIssueRevision(old, {...old, ...change}), false);
  }
});

const now = Date.parse("2026-12-26T00:00:00Z");
const ends_at = "2027-01-01T00:00:00Z";
test("public draft publication allowed only with unarchived program and future end", () => {
  const r = { status: "DRAFT", channel: "PUBLIC", ends_at };
  assert.equal(canPublishRelease(r,false,now), true);
  assert.equal(canPublishRelease(r,true,now), false);
  assert.equal(canPublishRelease({...r,status:"ACTIVE"},false,now), false);
  assert.equal(canPublishRelease({...r,ends_at:"2026-12-25T23:59:59Z"},false,now), false);
  assert.equal(canPublishRelease({...r,ends_at:"invalid"},false,now), false);
});

test("targeted draft is blocked even when quota/preview is valid until business approval", () => {
  const targeted = { status:"DRAFT",channel:"TARGETED",ends_at,quota:500,selected_count:10 };
  assert.equal(canPublishRelease(targeted,false,now), false);
});

test("release transitions only allow pause/resume/end on valid state and time", () => {
  for(const s of ["ACTIVE","SCHEDULED"])assert.deepEqual(releaseTransitions(s,ends_at,now),["pause","end"]);
  assert.deepEqual(releaseTransitions("PAUSED",ends_at,now),["resume","end"]);
  for(const s of ["DRAFT","ENDED"])assert.deepEqual(releaseTransitions(s,ends_at,now),[]);
  assert.deepEqual(releaseTransitions("ACTIVE",ends_at,Date.parse(ends_at)),[]);
});

const delivery = {
  status:"FAILED_PERMANENT",event_type:"VOUCHER_GRANTED",next_attempt_at:"2026-12-25T00:00:00Z",
  accepted_at:null,provider_message_id:null,attempt_count:2,
};
const attempts = [{attempt_no:1,status:"FAILED",provider_message_id:null},{attempt_no:2,status:"RETRYABLE",provider_message_id:null}];
test("retry requires complete confirmed failed evidence, reached due time and supported event", () => {
  assert.equal(retryEligibility(delivery,attempts,2,now),null);
  assert.ok(retryEligibility({...delivery,next_attempt_at:"2026-12-27T00:00:00Z"},attempts,2,now));
  assert.ok(retryEligibility({...delivery,event_type:"STAFF_INVITED"},attempts,2,now));
  for(const status of ["PENDING","SENDING","PROVIDER_ACCEPTED","OUTCOME_UNKNOWN","CANCELLED"])
    assert.ok(retryEligibility({...delivery,status},attempts,2,now));
});

test("retry never enabled when any attempt uncertain or accepted, with missing or duplicated history", () => {
  for(const status of ["UNKNOWN","REQUESTED","ACCEPTED"])assert.ok(retryEligibility(delivery,[{...attempts[0],status},attempts[1]],2,now));
  assert.ok(retryEligibility(delivery,[attempts[1]],2,now));
  assert.ok(retryEligibility(delivery,[attempts[1],attempts[1]],2,now));
  assert.ok(retryEligibility({...delivery,attempt_count:3},attempts,2,now));
  assert.ok(retryEligibility({...delivery,accepted_at:"2026-12-25T00:01:00Z"},attempts,2,now));
  assert.ok(retryEligibility(delivery,[{...attempts[0],provider_message_id:"accepted"},attempts[1]],2,now));
});

test("positive integer VND, quota and threshold reject blank, exponent, fractional or overflow", () => {
  assert.equal(integerValue("100",1,100),100);
  assert.equal(integerValue(" 0 ",0,10),0);
  for(const value of ["","-1","1.2","1e3","Infinity","NaN","101","99999999999999999"])assert.equal(integerValue(value,1,100),null);
});

test("Vietnam civil datetime does not depend on runtime time zone", () => {
  assert.equal(vietnamDateTime("2026-12-31T23:59"),"2026-12-31T16:59:00.000Z");
  assert.equal(vietnamDateTime("2027-01-01T00:00:01"),"2026-12-31T17:00:01.000Z");
  assert.equal(vietnamInput("2026-12-31T17:00:01Z"),"2027-01-01T00:00:01");
  assert.equal(vietnamDateTime("2026-02-30T10:00"),null);
  assert.equal(vietnamDateTime("2026-01-01T24:00"),null);
});

test("report inclusive date to exclusive next day, including year and leap day boundaries", () => {
  assert.deepEqual(reportRange("2026-12-01","2026-12-31"),{from:"2026-12-01",to:"2027-01-01"});
  assert.deepEqual(reportRange("2028-02-29","2028-02-29"),{from:"2028-02-29",to:"2028-03-01"});
  assert.equal(nextDate("2027-02-29"),null);
  assert.equal(reportRange("2026-12-31","2026-12-01"),null);
  assert.equal(reportRange("","2026-12-31"),null);
});

test("audit display uses an allowlist, excludes secrets, raw content and arbitrary nested data", () => {
  const result=safeAuditChanges({
    status:"ACTIVE",version:2,program_code:"KM-000001",reason:"email@example.invalid",
    password_hash:"hash",token:"private",payload:{email:"hidden"},key:"secret",
    code:"arbitrary sensitive value",order_code:"https://example.invalid/token",
    email:"private@example.invalid",
  });
  assert.deepEqual(result,[["Mã nghiệp vụ","KM-000001"],["Trạng thái","ACTIVE"],["Phiên bản","2"]]);
  assert.deepEqual(safeAuditChanges({status:"my-password",version:"secret",code:"token"}),[]);
});

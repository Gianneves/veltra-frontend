export interface User {
  id: string;
  name: string;
  avatarUrl?: string | null;
  stravaId: number;
  birthDate?: string | null;
}

export interface UserProfile {
  id: string;
  name: string;
  avatarUrl?: string | null;
  stravaId: number;
  birthDate: string | null;
  healthConsent: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type HealthAlertSeverity = "info" | "attention" | "medical";

export interface HealthAlert {
  key: string;
  severity: HealthAlertSeverity;
  title: string;
  message: string;
  recommendation: string;
  activityId?: string;
  evidence?: Record<string, number | string>;
}

export interface HealthOverview {
  age: number | null;
  birthDate: string | null;
  predictedMaxHeartRate: number | null;
  alerts: HealthAlert[];
  disclaimer: string;
}

export interface DistanceAgeRule {
  label: string;
  minKm: number;
  maxKm: number | null;
  minAge: number;
  clearanceBelowAge: number;
}

export interface AgePlanAdjustment {
  age: number;
  maxLongRunKm?: number;
  maxWeeklyKm?: number;
  maxQualitySessions?: number;
  volumeFactor?: number;
  reason: string;
}

export interface AgeDistanceAssessment {
  age?: number;
  distanceKm: number;
  allowed: boolean;
  requiresMedicalClearance: boolean;
  recommendedMinAge: number;
  message?: string;
}

export interface HealthPolicy {
  age: number | null;
  birthDate: string | null;
  predictedMaxHeartRate: number | null;
  planAdjustment: AgePlanAdjustment | null;
  distanceRules: DistanceAgeRule[];
  assessment: AgeDistanceAssessment | null;
  checkup: { severity: "info" | "medical"; message: string } | null;
  disclaimer: string;
}

export interface ActivityLap {
  id?: number;
  name?: string;
  distance: number;
  movingTime: number;
  elapsedTime?: number;
  averageSpeed?: number;
  maxSpeed?: number;
  averageCadence?: number;
}

export interface Activity {
  id: string;
  name: string;
  distance: number;
  movingTime: number;
  elapsedTime: number;
  averageSpeed: number;
  maxSpeed: number;
  averageHeartrate: number;
  maxHeartrate: number;
  totalElevationGain: number;
  startDate: string;
  type: string;
  sportType?: string;
  startDateLocal?: string | null;
  averageCadence?: number | null;
  maxWatts?: number | null;
  sufferScore?: number | null;
  laps?: ActivityLap[] | null;
}

export type TrainingSessionType =
  | "easy"
  | "interval"
  | "tempo"
  | "fartlek"
  | "long_run"
  | "rest"
  | "recovery"
  | "race"
  | "benchmark";

export interface TrainingSession {
  id: string;
  day: string;
  dayOrder?: number;
  type: TrainingSessionType;
  plannedDistance: number;
  plannedPace: number;
  notes: string;
  completed: boolean;
  adjusted?: boolean;
  adjustmentNote?: string | null;
  activityId?: string | null;
  actualDistance?: number | null;
  actualPace?: number | null;
  actualMovingTime?: number | null;
  matchScore?: number | null;
  matchMethod?: string | null;
  matchedAt?: string | null;
}

export interface TrainingPlan {
  id: string;
  weekStart: string;
  goalId?: string;
  focus?: string;
  coachNotes?: string;
  plannedWeeklyKm?: number | null;
  volumeAdjusted?: boolean;
  volumeAdjustedReason?: string | null;
  volumeAdjustedAt?: string | null;
  frozenAt?: string | null;
  frozenReason?: string | null;
  kind?: "plan" | "benchmark";
  supersededAt?: string | null;
  createdAt?: string | null;
  sessions: TrainingSession[];
}

export interface WeeklyStats {
  totalDistance: number;
  totalTime: number;
  runCount: number;
  weekStart: string;
}

export interface TypicalQuality {
  count: number;
  km: number;
  pace: number;
  repPace?: number;
  reps: string[];
}

export interface TrainingPattern {
  hasData: boolean;
  confidence: "low" | "medium" | "high";
  sampleSize: number;
  weeksAnalyzed: number;
  runsPerWeek: number;
  qualityPerWeek: number;
  weekdayRate: Record<string, number>;
  preferredRunDays: string[];
  preferredLongRunDay?: string | null;
  qualityDayRate: Record<string, number>;
  preferredQualityDays: string[];
  typeMix: Record<string, number>;
  typicalQuality: Partial<Record<"interval" | "tempo" | "fartlek", TypicalQuality>>;
  easyPace?: number | null;
  longRun?: { km: number; pace: number } | null;
}

export type GoalStatus =
  | "active"
  | "completed"
  | "pending_benchmark"
  | "benchmark_failed"
  | "plan_failed"
  | "superseded";

export interface Goal {
  id: string;
  title: string;
  targetDistance: number;
  targetDate: string;
  startDate?: string | null;
  discipline: string;
  currentProgress: number;
  status: GoalStatus;
  daysPerWeek: number;
  runDays?: string[];
  longRunDay?: string;
  benchmarkDate?: string | null;
  benchmarkBeforePlan?: boolean;
  threeKmTime: number;
  threeKmVerifiedAt?: string | null;
  benchmarkRetryAt?: string | null;
  targetTime?: number | null;
  longestRunDistance?: number;
  longestRunTime?: number;
  milestones: Milestone[];
}

export type AssessmentCode =
  | "RACE_TARGET_AGGRESSIVE"
  | "RACE_TARGET_IMPROBABLE"
  | "LONGEST_RUN_DECLARED"
  | "TRAINING_DAYS";

export type AssessmentChoice = "conservative" | "keep";

export interface AssessmentChoiceInput {
  code: AssessmentCode | string;
  choice: AssessmentChoice;
}

export interface RecentBestEffort {
  distanceKm: number;
  timeSeconds: number;
  paceSecondsPerKm: number;
  source: "laps" | "activity" | "benchmark";
  achievedAt?: string | null;
}

export interface GoalAssessmentEvidence {
  recentBestEfforts: RecentBestEffort[];
  recentForm: {
    windowStart: string;
    windowEnd: string;
    weeks: number;
    hasData: boolean;
    runs: number;
    weeklyKm: number;
    peakWeeklyKm: number;
    runsPerWeek: number;
    longestKm: number;
  } | null;
  declaredBenchmark: { timeSeconds: number } | null;
  verifiedBenchmark: { timeSeconds: number; verifiedAt: string } | null;
  declaredLongestRun: {
    distanceKm: number;
    timeSeconds: number | null;
  } | null;
  demonstratedLongestRun: {
    distanceKm: number;
    timeSeconds: number | null;
    achievedAt: string | null;
  } | null;
  level: "beginner" | "novice" | "intermediate" | "advanced";
  weeksToGoal: number | null;
}

export interface GoalInconsistency {
  code: AssessmentCode | string;
  message: string;
  declared: Record<string, unknown>;
  conservative: Record<string, unknown>;
}

export interface GoalAssessment {
  coachAvailable: boolean;
  summary: string;
  evidence: GoalAssessmentEvidence;
  inconsistencies: GoalInconsistency[];
}

export interface GoalSavePayload {
  title: string;
  targetDistance: number;
  targetDate: string;
  startDate?: string | null;
  discipline: string;
  benchmarkDate?: string;
  targetTime?: number | null;
  longestRunDistance?: number;
  longestRunTime?: number;
  runDays?: string[];
  longRunDay?: string;
  daysPerWeek?: number;
  assessmentChoices?: AssessmentChoiceInput[];
}

export interface Milestone {
  id: string;
  description: string;
  target: number;
  achieved: boolean;
}

export type AchievementCategory =
  | "milestone"
  | "distance"
  | "consistency"
  | "speed";

export type AchievementProgressUnit = "km" | "weeks" | "seconds" | "runs";

export interface AchievementProgress {
  current: number;
  target: number;
  unit: AchievementProgressUnit;
  higherIsBetter: boolean;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: AchievementCategory;
  earned: boolean;
  earnedDate?: string | null;
  progress?: AchievementProgress | null;
}

export interface BestEffort {
  distanceKm: number;
  timeSeconds: number;
  paceSecondsPerKm: number;
  activityId: string;
  activityName: string;
  achievedAt?: string | null;
}

export interface TimePrediction {
  distanceKm: number;
  timeSeconds: number;
  paceSecondsPerKm: number;
  basedOnDistanceKm: number;
  basedOnTimeSeconds: number;
}

export interface AchievementsResponse {
  trophies: Achievement[];
  bestEfforts: BestEffort[];
  predictions: TimePrediction[];
}

export type AdherenceVerdict = "no_plano" | "proximo" | "diferente";

export interface ActivityInsightContent {
  summary: string;
  performance: string;
  workoutType: string;
  plan: string | null;
  tips: string[];
}

export interface ActivityInsight {
  id: string;
  activityId: string;
  status: "pending" | "completed" | "failed";
  content: ActivityInsightContent | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface InsightFeedItem extends ActivityInsight {
  activityName: string;
  activityDate: string | null;
  activityType: string | null;
  distanceKm: number;
  paceSecondsPerKm: number;
  verdict: AdherenceVerdict | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "coach";
  content: string;
  timestamp: string;
}

export interface CoachConversation {
  id: string;
  title: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ProposalSessionBefore {
  day: string;
  type: string;
  plannedDistance: number;
  plannedPace: number;
}

export interface ProposalSessionChanges {
  type?: TrainingSessionType;
  plannedDistance?: number;
  plannedPace?: number;
  day?: string;
  notes?: string;
}

export interface ProposalWeekVolume {
  weekStart: string;
  plannedKm: number;
}

export interface ProposalWeeksWindow {
  weeks: ProposalWeekVolume[];
}

export type ProposalBefore = ProposalSessionBefore | ProposalWeeksWindow;
export type ProposalChanges = ProposalSessionChanges | ProposalWeeksWindow;

export interface CoachProposal {
  session?: number;
  sessionId?: string;
  planId?: string;
  before: ProposalBefore;
  changes: ProposalChanges;
  reason: string;
  key?: string;
  reportId?: string;
  kind?: GuidanceProposalKind;
}

export type CoachRejectionCode =
  | "INVALID_SESSION"
  | "PAST_OR_REST"
  | "OUT_OF_RANGE"
  | "AGE_CAP"
  | "EMPTY_CHANGES"
  | "MALFORMED"
  | "DAY_COLLISION"
  | "NO_REST_DAY"
  | "NO_FUTURE_WEEK";

export interface CoachRejection {
  session: number | null;
  code: CoachRejectionCode;
  message: string;
}

export interface StreakData {
  currentStreak: number;
  bestStreak: number;
}

export type WeeklyReviewState =
  | "no_plan"
  | "not_started"
  | "waiting_anchor"
  | "pending"
  | "partial"
  | "final"
  | "failed";

export type WeeklyReviewStatus = "pending" | "partial" | "final" | "failed";

export type WeeklyReviewAnchorType = "race" | "long_run" | null;

export interface WeeklyReviewAnchor {
  type: WeeklyReviewAnchorType;
  completed: boolean;
}

export type WeeklyReviewSessionStatus = "done" | "missed" | "swapped" | "pending";

export interface WeeklyReviewAchievement {
  kind: "trophy" | "best_effort";
  name: string;
  detail: string;
  date: string;
}

export interface WeeklyReviewContent {
  overview: string;
  wentWell: string[];
  toImprove: string[];
  goalLink: string;
  achievements: WeeklyReviewAchievement[];
}

export interface WeeklyReviewLongRun {
  plannedKm: number;
  actualKm: number;
  status: WeeklyReviewSessionStatus;
}

export interface WeeklyReviewQuality {
  planned: number;
  completed: number;
  missed: number;
  swapped: number;
}

export interface WeeklyReviewMetrics {
  plannedKm: number;
  actualKm: number;
  plannedSessions: number;
  completedSessions: number;
  longRun: WeeklyReviewLongRun | null;
  quality: WeeklyReviewQuality;
  pace: { planned: number; actual: number } | null;
  extraActivities: number;
  noRuns: boolean;
  noRunSessions: boolean;
}

export interface WeeklyReview {
  id: string;
  weekStart: string;
  status: WeeklyReviewStatus;
  generatedAt: string | null;
  finalizedAt: string | null;
  content: WeeklyReviewContent | null;
  metrics: WeeklyReviewMetrics;
  proposals: WeeklyReviewProposal[];
  decisions: WeeklyReviewDecision[];
  lateActivities: { count: number; note: string } | null;
}

export interface WeeklyReviewProposal {
  key: string;
  sessionId: string;
  planId: string;
  weekStart: string;
  before: ProposalSessionBefore;
  changes: ProposalSessionChanges;
  reason: string;
}

export interface WeeklyReviewDecision {
  proposalKey: string;
  sessionId: string;
  planId: string;
  weekStart: string;
  changes: ProposalSessionChanges;
  decision: "applied" | "rejected";
  reason: {
    proposal: string;
    athlete?: string;
  };
  decidedAt: string;
}

export interface WeeklyReviewView {
  weekStart: string;
  state: WeeklyReviewState;
  anchor: WeeklyReviewAnchor;
  review: WeeklyReview | null;
}

export interface WeeklyReviewLatest {
  weekStart: string | null;
  review: WeeklyReview | null;
  currentWeek: {
    weekStart: string;
    hasPlan: boolean;
    state: WeeklyReviewState;
  };
}

export type CalibrationState =
  | "no_plan"
  | "not_started"
  | "not_enough_evidence"
  | "partial"
  | "final"
  | "applied"
  | "rejected"
  | "failed";

export interface CalibrationMissingEvidence {
  benchmarkCompleted: boolean;
  completedSessions: number;
  requiredSessions: 2;
}

export interface CalibrationPaces {
  easy: number;
  recovery: number;
  threshold: number;
  interval: number;
  rep: number;
  goal: number;
}

export interface CalibrationSessionSnapshot {
  type: string;
  day: string;
  plannedDistance: number;
  plannedPace: number;
  notes: string | null;
}

export interface CalibrationSessionChanges {
  plannedDistance?: number;
  plannedPace?: number;
  notes?: string | null;
}

export interface CalibrationSessionDiff {
  sessionId: string;
  day: string;
  type: string;
  before: CalibrationSessionSnapshot;
  after: CalibrationSessionSnapshot;
  changes: CalibrationSessionChanges;
}

export interface CalibrationWeekDiff {
  weekStart: string;
  plannedKmBefore: number;
  plannedKmAfter: number;
  longRunKmBefore: number;
  longRunKmAfter: number;
  sessions: CalibrationSessionDiff[];
}

export interface CalibrationContent {
  summary: string;
  changes: {
    paces: {
      before: CalibrationPaces;
      after: CalibrationPaces;
    };
    weeks: CalibrationWeekDiff[];
  };
}

export interface CalibrationDecision {
  decision: "applied" | "rejected";
  reason: string | null;
  decidedAt: string;
}

export interface CalibrationRecord {
  id: string;
  weekStart: string;
  status: "partial" | "final" | "applied" | "rejected" | "failed";
  generatedAt: string | null;
  finalizedAt: string | null;
  content: CalibrationContent | null;
  decision: CalibrationDecision | null;
}

export interface CalibrationView {
  state: CalibrationState;
  weekStart: string | null;
  missingEvidence: CalibrationMissingEvidence | null;
  applicable: boolean;
  calibration: CalibrationRecord | null;
}

export type GuidanceProposalKind =
  | "session_change"
  | "return_session"
  | "progression_freeze";

export type GuidanceRisk = "self_care" | "professional" | "emergency";

export type GuidanceReportStatus =
  | "guidance"
  | "awaiting_return"
  | "awaiting_follow_up"
  | "closed";

export type GuidanceDecisionValue = "applied" | "rejected";

export interface GuidanceDecision {
  proposalKey: string;
  kind: GuidanceProposalKind;
  decision: GuidanceDecisionValue;
  changes: ProposalChanges;
  reason: { proposal: string; athlete?: string };
  decidedAt: string;
}

export interface GuidanceProposal extends CoachProposal {
  key: string;
  reportId: string;
  kind: GuidanceProposalKind;
}

export interface GuidanceReport {
  id: string;
  conversationId: string;
  status: GuidanceReportStatus;
  risk: GuidanceRisk | null;
  returnSessionId: string | null;
  guidanceMessageId: string | null;
  followUpMessageId: string | null;
  question: string | null;
  decisions: GuidanceDecision[];
  followUpAskedAt: string | null;
  followUpAnsweredAt: string | null;
  createdAt: string | null;
}

export type CoachUpdateKind = "weekly_review" | "insight";

export interface CoachUpdateItem {
  kind: CoachUpdateKind;
  contentId: string;
}

export interface CoachUpdatesStatus {
  hasUnread: boolean;
}

export type BodyMeasurementField =
  | "weightKg"
  | "heightCm"
  | "waistCm"
  | "hipCm"
  | "armCm"
  | "thighCm";

export type BodyMeasurementValues = Record<
  BodyMeasurementField,
  number | null
>;

export type BodyMeasurementInput = Partial<Record<BodyMeasurementField, number | null>>;

export interface BodyMeasurementLatestEntry {
  value: number;
  date: string;
}

export type BodyMeasurementsLatest = Record<
  BodyMeasurementField,
  BodyMeasurementLatestEntry | null
>;

export interface BodyMeasurementRecord extends BodyMeasurementValues {
  id: string;
  date: string;
}

export interface BodyMeasurementsView {
  consent: boolean;
  latest: BodyMeasurementsLatest;
  measurements: BodyMeasurementRecord[];
}

export interface StrengthWorkoutHistoryEntry {
  date: string;
  sets: number;
  reps: number;
  loadKg: number;
}

export interface StrengthWorkoutExercise {
  id: string;
  position: number;
  name: string;
  sets: number;
  reps: number;
  loadKg: number;
  history?: StrengthWorkoutHistoryEntry[];
}

export interface StrengthWorkout {
  id: string;
  userId: string;
  date: string;
  name: string;
  completed: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  exercises: StrengthWorkoutExercise[];
}

export interface StrengthWorkoutDetail extends StrengthWorkout {
  exercises: (StrengthWorkoutExercise & {
    history: StrengthWorkoutHistoryEntry[];
  })[];
}

export interface StrengthWorkoutExercisePayload {
  name: string;
  sets: number;
  reps: number;
  loadKg: number;
}

export interface StrengthWorkoutSavePayload {
  date: string;
  name: string;
  exercises: StrengthWorkoutExercisePayload[];
}

export type StrengthWorkoutUpdatePayload = Omit<
  StrengthWorkoutSavePayload,
  "date"
>;

export interface StrengthWorkoutMutationResult {
  ok: boolean;
  workout?: StrengthWorkoutDetail;
  code?: string;
  message?: string;
  workoutId?: string;
}

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  attribution: string;
  author: string;
  license: string;
  imageAttribution: string;
  imageAuthor: string;
  imageLicense: string;
}

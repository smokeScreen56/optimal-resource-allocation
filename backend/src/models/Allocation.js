import mongoose from 'mongoose';

const assignmentSubSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    professorId: { type: String, required: true },
    professorName: { type: String, required: true },
    preferenceRank: { type: Number, default: null },
    cost: { type: Number, default: 0 }
  },
  { _id: false }
);

const unallocatedSubSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    reason: { type: String, default: 'Capacity or preference bottleneck' }
  },
  { _id: false }
);

const professorSummarySubSchema = new mongoose.Schema(
  {
    professorId: { type: String, required: true },
    professorName: { type: String, required: true },
    department: { type: String, default: '' },
    capacity: { type: Number, required: true },
    allocatedCount: { type: Number, required: true },
    remainingCapacity: { type: Number, required: true },
    assignedStudents: { type: [String], default: [] }
  },
  { _id: false }
);

const allocationSchema = new mongoose.Schema(
  {
    algorithm: {
      type: String,
      required: true,
      enum: ['kuhn', 'ford-fulkerson', 'min-cost-max-flow']
    },
    algorithmLabel: {
      type: String,
      required: true
    },
    totalStudents: { type: Number, required: true, default: 0 },
    totalProfessors: { type: Number, required: true, default: 0 },
    totalCapacity: { type: Number, required: true, default: 0 },
    allocatedCount: { type: Number, required: true, default: 0 },
    unallocatedCount: { type: Number, required: true, default: 0 },
    allocationPercentage: { type: Number, required: true, default: 0 },
    totalFlow: { type: Number, required: true, default: 0 },
    totalCost: { type: Number, required: true, default: 0 },
    executionTime: { type: Number, required: true, default: 0 },
    assignments: { type: [assignmentSubSchema], default: [] },
    unallocatedStudents: { type: [unallocatedSubSchema], default: [] },
    professorSummary: { type: [professorSummarySubSchema], default: [] },
    augmentingPaths: { type: [mongoose.Schema.Types.Mixed], default: [] },
    steps: { type: [mongoose.Schema.Types.Mixed], default: [] },
    graph: { type: mongoose.Schema.Types.Mixed, default: null },
    residualGraph: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

export const Allocation = mongoose.model('Allocation', allocationSchema);


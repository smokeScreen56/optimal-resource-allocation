import mongoose from 'mongoose';

const professorSchema = new mongoose.Schema(
  {
    professorId: {
      type: String,
      required: [true, 'Professor ID is required'],
      unique: true,
      trim: true
    },
    name: {
      type: String,
      required: [true, 'Professor name is required'],
      trim: true
    },
    capacity: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Capacity must be an integer'
      }
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

export const Professor = mongoose.model('Professor', professorSchema);


import mongoose, { Schema, Document } from "mongoose";

export interface ISubSymptom {
  subSymptomId: string;
  label: string;
  mappedSymptomId?: string;
  triggersRedFlag?: boolean;
}

export interface ISymptom extends Document {
  symptomId: string;
  name: string;
  displayName: string;
  clinicalName?: string;
  bodyPart?: string;
  category:
    | "General"
    | "Respiratory"
    | "Cardiovascular"
    | "Gastrointestinal"
    | "Neurological"
    | "Musculoskeletal"
    | "Dermatological"
    | "Urinary"
    | "ENT"
    | "Other";
  description: string;
  isRedFlagIndicator?: boolean;
  subSymptoms?: ISubSymptom[];
}

const SubSymptomSchema: Schema = new Schema(
  {
    subSymptomId: { type: String, required: true },
    label: { type: String, required: true, trim: true },
    mappedSymptomId: { type: String },
    triggersRedFlag: { type: Boolean, default: false },
  },
  { _id: false }
);

const SymptomSchema: Schema = new Schema(
  {
    symptomId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, lowercase: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    clinicalName: { type: String, trim: true },
    bodyPart: { type: String, trim: true, index: true },
    category: {
      type: String,
      required: true,
      enum: [
        "General",
        "Respiratory",
        "Cardiovascular",
        "Gastrointestinal",
        "Neurological",
        "Musculoskeletal",
        "Dermatological",
        "Urinary",
        "ENT",
        "Other",
      ],
      index: true,
    },
    description: { type: String, required: true },
    isRedFlagIndicator: { type: Boolean, default: false },
    subSymptoms: { type: [SubSymptomSchema], default: [] },
  },
  { timestamps: true }
);

export const Symptom = mongoose.model<ISymptom>("Symptom", SymptomSchema);

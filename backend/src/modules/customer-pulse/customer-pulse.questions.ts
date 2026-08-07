import type { CustomerPulseQuestionType } from "./customer-pulse.validators.js";

export interface CustomerPulseQuestion {
  key: string;
  type: CustomerPulseQuestionType;
  label: string;
  required: boolean;
  options?: string[];
  min?: number;
  max?: number;
}

export const customerPulseQuestions: CustomerPulseQuestion[] = [
  {
    key: "visit_rating",
    type: "single_choice",
    label: "How would you describe today's visit?",
    required: true,
    options: ["😊 Excellent", "🙂 Very Good", "😐 Good", "🙁 Average", "😞 Needs Improvement"]
  },
  {
    key: "customer_statement",
    type: "single_choice",
    label: "Which statement best describes you right now?",
    required: true,
    options: [
      "I can imagine living here.",
      "I want to compare more options.",
      "I need to discuss with my family.",
      "I need more information.",
      "I'm still exploring."
    ]
  },
  {
    key: "decision_factors",
    type: "multi_choice",
    label: "What matters most before making your decision?",
    required: true,
    options: ["Price", "Location", "Amenities", "Loan", "Family", "Investment", "Other"]
  },
  {
    key: "decision_timeline",
    type: "single_choice",
    label: "When would you ideally like to make your decision?",
    required: true,
    options: ["Immediately", "Within One Month", "1–3 Months", "Later"]
  },
  {
    key: "contact_method",
    type: "single_choice",
    label: "How would you like us to stay in touch?",
    required: true,
    options: ["Call", "WhatsApp", "Email", "I'll contact you"]
  },
  {
    key: "explanation_feedback",
    type: "text",
    label: "Is there anything we could have explained better?",
    required: false
  },
  {
    key: "additional_feedback",
    type: "text",
    label: "Anything else you would like us to know?",
    required: false
  }
];

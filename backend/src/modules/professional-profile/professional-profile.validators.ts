import { z } from "zod";

export const PROPERTY_TYPES = ["Apartment", "Villa", "Plot", "Commercial", "Luxury", "Industrial", "Mixed"] as const;
export const CUSTOMER_SEGMENTS = ["Residential", "Commercial", "Luxury", "Investment", "Mixed"] as const;

const skillRatingSchema = z.coerce.number().int().min(1).max(5);

export const professionalProfilePayloadSchema = z.object({
  employeeId: z.string().uuid().optional(),
  totalSalesExperienceYears: z.coerce.number().int().min(0).max(50),
  lifetimeBookings: z.coerce.number().int().min(0),
  lifetimeSqFtSold: z.coerce.number().int().min(0),
  lifetimeRevenue: z.coerce.number().min(0).nullable().optional(),
  highestValueDealClosed: z.coerce.number().min(0).nullable().optional(),
  propertyExpertise: z.array(z.enum(PROPERTY_TYPES)).min(1),
  skillRatings: z.object({
    negotiation: skillRatingSchema,
    closing: skillRatingSchema,
    customerHandling: skillRatingSchema,
    documentation: skillRatingSchema,
    presentation: skillRatingSchema,
    communication: skillRatingSchema,
    followUp: skillRatingSchema,
    referralGeneration: skillRatingSchema
  }),
  languagesSpoken: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
  preferredPropertyType: z.array(z.enum(PROPERTY_TYPES)).max(7).default([]),
  preferredSalesRegion: z.string().trim().max(120).nullable().optional(),
  preferredCustomerSegment: z.enum(CUSTOMER_SEGMENTS).nullable().optional()
});

export const professionalProfileEmployeeParamsSchema = z.object({
  employeeId: z.string().uuid()
});

export type ProfessionalProfileInput = z.infer<typeof professionalProfilePayloadSchema>;

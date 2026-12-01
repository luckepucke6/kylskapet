// Hushållets inställningar (listor med fritext)
export interface HouseholdSettings {
  allergies: string[];
  diets: string[];
  dislikes: string[];
  tools: string[];
}

// Tomma inställningar när ingen rad finns
export const EMPTY_SETTINGS: HouseholdSettings = {
  allergies: [],
  diets: [],
  dislikes: [],
  tools: [],
};

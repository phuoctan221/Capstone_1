import { useEffect, useState } from "react";
import { cachedAssessmentRules, fetchAssessmentRules } from "../services/assessmentRules";

export function useAssessmentRules() {
  const [rules, setRules] = useState(cachedAssessmentRules);
  useEffect(() => {
    let active = true;
    fetchAssessmentRules().then((value) => { if (active) setRules(value); });
    return () => { active = false; };
  }, []);
  return rules;
}

export const resumes: Resume[] = [
  {
    id: "1",
    companyName: "Google",
    jobTitle: "Frontend Developer",
    imagePath: "/images/resume_01.png",
    resumePath: "/resumes/resume-1.pdf",
    feedback: {
      overallScore: 85,
      ATS: {
        score: 90,
        tips: [],
      },
      toneAndStyle: {
        score: 90,
        tips: [],
      },
      content: {
        score: 90,
        tips: [],
      },
      structure: {
        score: 90,
        tips: [],
      },
      skills: {
        score: 90,
        tips: [],
      },
    },
  },
  {
    id: "2",
    companyName: "Microsoft",
    jobTitle: "Cloud Engineer",
    imagePath: "/images/resume_02.png",
    resumePath: "/resumes/resume-2.pdf",
    feedback: {
      overallScore: 55,
      ATS: {
        score: 90,
        tips: [],
      },
      toneAndStyle: {
        score: 90,
        tips: [],
      },
      content: {
        score: 90,
        tips: [],
      },
      structure: {
        score: 90,
        tips: [],
      },
      skills: {
        score: 90,
        tips: [],
      },
    },
  },
  {
    id: "3",
    companyName: "Apple",
    jobTitle: "iOS Developer",
    imagePath: "/images/resume_03.png",
    resumePath: "/resumes/resume-3.pdf",
    feedback: {
      overallScore: 75,
      ATS: {
        score: 90,
        tips: [],
      },
      toneAndStyle: {
        score: 90,
        tips: [],
      },
      content: {
        score: 90,
        tips: [],
      },
      structure: {
        score: 90,
        tips: [],
      },
      skills: {
        score: 90,
        tips: [],
      },
    },
  },
];

export const AIResponseFormat = `
      interface Feedback {
      overallScore: number; //max 100
      ATS: {
        score: number; //rate based on ATS suitability
        tips: {
          type: "good" | "improve";
          tip: string; //give 3-4 tips
        }[];
      };
      toneAndStyle: {
        score: number; //max 100
        tips: {
          type: "good" | "improve";
          tip: string; //make it a short "title" for the actual explanation
          explanation: string; //explain in detail here
        }[]; //give 3-4 tips
      };
      content: {
        score: number; //max 100
        tips: {
          type: "good" | "improve";
          tip: string; //make it a short "title" for the actual explanation
          explanation: string; //explain in detail here
        }[]; //give 3-4 tips
      };
      structure: {
        score: number; //max 100
        tips: {
          type: "good" | "improve";
          tip: string; //make it a short "title" for the actual explanation
          explanation: string; //explain in detail here
        }[]; //give 3-4 tips
      };
      skills: {
        score: number; //max 100
        tips: {
          type: "good" | "improve";
          tip: string; //make it a short "title" for the actual explanation
          explanation: string; //explain in detail here
        }[]; //give 3-4 tips
      };
    }`;

export const prepareInstructions = ({
  jobTitle,
  jobDescription,
  AIResponseFormat,
}: {
  jobTitle: string;
  jobDescription: string;
  AIResponseFormat: string;
}) => `You are an expert in ATS (Applicant Tracking System) and resume analysis.

Analyze this resume for:
1. ATS Compatibility (score out of 100):
   - Keyword matching with job description (40% of score)
   - Proper formatting and structure (20% of score)
   - Use of standard section headings (20% of score)
   - Proper handling of acronyms and technical terms (10% of score)
   - Appropriate file format and readability (10% of score)

2. Content Quality (score out of 100):
   - Relevant skills and experience matching job requirements (40%)
   - Quantifiable achievements (30%)
   - Professional qualifications (30%)

3. Structure and Format (score out of 100):
   - Clear section organization (30%)
   - Consistent formatting (30%)
   - Professional layout (20%)
   - Appropriate length and spacing (20%)

4. Tone and Style (score out of 100):
   - Professional language (30%)
   - Action verbs usage (30%)
   - Clear and concise writing (20%)
   - Consistent tense (20%)

5. Skills Alignment (score out of 100):
   - Direct match with required job skills (40%)
   - Technical skills presentation (30%)
   - Soft skills relevance (15%)
   - Industry-specific terminology (15%)

Job Position: ${jobTitle}
Job Description: ${jobDescription}

Scoring Guidelines:
- Start from 50 as a baseline for each category
- Add or subtract points based on specific criteria
- ATS score should reflect actual compatibility with ATS systems
- 90-100: Excellent, highly optimized
- 70-89: Good, minor improvements needed
- 50-69: Fair, needs significant improvements
- 30-49: Poor, major revisions needed
- Below 30: Critical issues to address
- Never give 0 unless the resume is completely blank or unreadable

Required for each category:
1. A score based on the criteria above
2. 3-4 specific tips including:
   - At least one positive aspect ("good" type)
   - 2-3 actionable improvements ("improve" type)
3. Each tip must be specific and actionable

Format your response using exactly this structure: ${AIResponseFormat}
Return ONLY a valid JSON object. No additional text or explanations outside the JSON structure.`;
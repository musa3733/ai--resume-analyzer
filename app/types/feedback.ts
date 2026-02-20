export interface FeedbackTip {
    type: "good" | "improve";
    tip: string;
    explanation: string;
}

export interface SectionFeedback {
    score: number;
    tips: FeedbackTip[];
}

export interface Feedback {
    overallScore: number;
    ATS: {
        score: number;
        tips: Array<{
            type: "good" | "improve";
            tip: string;
        }>;
    };
    toneAndStyle: SectionFeedback;
    content: SectionFeedback;
    structure: SectionFeedback;
    skills: SectionFeedback;
}

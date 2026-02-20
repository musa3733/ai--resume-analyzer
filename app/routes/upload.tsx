import {type FormEvent, useState} from 'react'
import { Navbar } from '~/components/Navbar';
import FileUploader from "~/components/FileUploader";
import {usePuterStore} from "~/lib/puter";
import {useNavigate} from "react-router";
import {convertPdfToImage} from "~/lib/pdf2img";
import { generateUUID } from '~/lib/utilis';
import {prepareInstructions} from "../../constants";

const Upload = () => {
    const { auth, isLoading, fs, ai, kv } = usePuterStore();
    const navigate = useNavigate();
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState('');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const handleFileSelect = (file: File | null) => {
        setSelectedFile(file);
    }

    const handleAnalyze = async ({ companyName, jobTitle, jobDescription, file }: { companyName: string, jobTitle: string, jobDescription: string, file: File  }) => {
        try {
            setIsProcessing(true);

            setStatusText('Uploading the file...');
            const uploadedFile = await fs.upload([file]);
            if(!uploadedFile) {
                throw new Error('Failed to upload file');
            }

            setStatusText('Converting to image...');
            const imageFile = await convertPdfToImage(file);
            if(!imageFile?.file) {
                throw new Error('Failed to convert PDF to image');
            }

            setStatusText('Uploading the image...');
            const uploadedImage = await fs.upload([imageFile.file]);
            if(!uploadedImage) {
                throw new Error('Failed to upload image');
            }

            setStatusText('Preparing data...');
            const uuid = generateUUID();
            const data = {
                id: uuid,
                resumePath: uploadedFile.path,
                imagePath: uploadedImage.path,
                companyName, 
                jobTitle, 
                jobDescription,
                feedback: '',
            }
            await kv.set(`resume:${uuid}`, JSON.stringify(data));

            setStatusText('Analyzing...');

            const feedback = await ai.feedback(
                uploadedFile.path,
                prepareInstructions({ 
                    jobTitle, 
                    jobDescription,
                    AIResponseFormat: 'json'
                })
            );
            
            if (!feedback) {
                throw new Error('AI service did not respond. Please ensure you are authenticated with Puter and try again.');
            }

            if (!feedback.message) {
                console.error('Invalid feedback response:', feedback);
                throw new Error('Invalid response from AI service. Please try again.');
            }

            let feedbackText = '';
            if (typeof feedback.message.content === 'string') {
                feedbackText = feedback.message.content;
            } else if (Array.isArray(feedback.message.content) && feedback.message.content.length > 0) {
                feedbackText = feedback.message.content[0].text;
            } else {
                console.error('Unexpected feedback format:', feedback.message);
                throw new Error('Unexpected response format from AI service. Please try again.');
            }

            let parsedFeedback: any;
            // helper: strip code fences and extract JSON
            const sanitizeJsonString = (text: string) => {
                if (!text) return text;
                let t = text.trim();

                // If wrapped in triple backticks, extract inner content
                const fenceMatch = t.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
                if (fenceMatch && fenceMatch[1]) {
                    t = fenceMatch[1].trim();
                }

                // If there's leading non-json text, take substring from first '{' to last '}'
                const first = t.indexOf('{');
                const last = t.lastIndexOf('}');
                if (first !== -1 && last !== -1 && last > first) {
                    t = t.slice(first, last + 1);
                }

                return t;
            };

            // helper: convert tips array of strings to structured tips
            const normalizeTips = (tipsRaw: any[]) => {
                if (!Array.isArray(tipsRaw)) return [];
                return tipsRaw.map((it) => {
                    // If it's already an object with tip property, use it directly
                    if (typeof it === 'object' && it !== null && 'tip' in it) {
                        return {
                            type: (it.type === 'good' ? 'good' : 'improve') as 'good' | 'improve',
                            tip: String(it.tip ?? '').trim(),
                            explanation: it.explanation ?? '',
                        };
                    }
                    
                    // Otherwise treat as string
                    const s = String(it ?? '').trim();
                    // infer type from prefix like 'Good:' or 'Improve:'
                    const m = s.match(/^\s*(Good|Improve)\s*:\s*(.*)$/i);
                    if (m) {
                        return {
                            type: m[1].toLowerCase() === 'good' ? 'good' : 'improve',
                            tip: m[2].trim(),
                            explanation: '',
                        };
                    }
                    return { type: 'improve', tip: s, explanation: '' };
                });
            };

            try {
                const sanitized = sanitizeJsonString(feedbackText);
                parsedFeedback = JSON.parse(sanitized);

                console.log('AI feedback raw (after sanitize):', parsedFeedback);

                // support alternative keys (snake_case) and map to expected shape
                const map = (obj: any) => {
                    if (!obj || typeof obj !== 'object') return null;
                    // direct mapping if already in expected form
                    if (obj.ATS || obj.toneAndStyle) return obj;

                    const out: any = {};
                    // ATS
                    const ats = obj.ats_compatibility ?? obj.ats ?? obj.atsCompatibility ?? obj.ATS;
                    if (ats) out.ATS = { score: ats.score ?? ats.total_score ?? 0, tips: ats.tips ?? ats.tip_list ?? [] };

                    // content
                    const content = obj.content_quality ?? obj.contentQuality ?? obj.content;
                    if (content) out.content = { score: content.score ?? 0, tips: content.tips ?? content.tip_list ?? [] };

                    // structure
                    const structure = obj.structure_format ?? obj.structureFormat ?? obj.structure;
                    if (structure) out.structure = { score: structure.score ?? 0, tips: structure.tips ?? structure.tip_list ?? [] };

                    // tone/style
                    const tone = obj.tone_style ?? obj.toneStyle ?? obj.toneAndStyle;
                    if (tone) out.toneAndStyle = { score: tone.score ?? 0, tips: tone.tips ?? tone.tip_list ?? [] };

                    // skills
                    const skills = obj.skills_alignment ?? obj.skillsAlignment ?? obj.skills;
                    if (skills) out.skills = { score: skills.score ?? 0, tips: skills.tips ?? skills.tip_list ?? [] };

                    // overall
                    const overall = obj.overall_assessment ?? obj.overallAssessment ?? obj.overall;
                    if (overall) out.overallScore = overall.total_score ?? overall.score ?? obj.overallScore ?? 0;

                    return out;
                };

                let normalized = parsedFeedback;
                // if shape not matching, try mapping
                if (!parsedFeedback.ATS && (parsedFeedback.ats_compatibility || parsedFeedback.ats)) {
                    normalized = map(parsedFeedback);
                }

                // Ensure sections exist
                const sections = ['ATS', 'toneAndStyle', 'content', 'structure', 'skills'];
                for (const section of sections) {
                    const secRaw = normalized[section] ?? {};
                    // coerce score
                    const score = Number(secRaw.score ?? secRaw.total_score ?? 0);
                    const sscore = Number.isFinite(score) && !Number.isNaN(score) ? Math.max(0, Math.min(100, Math.round(score))) : 50;

                    // normalize tips (strings -> objects)
                    let tips = secRaw.tips ?? secRaw.tip_list ?? [];
                    if (!Array.isArray(tips)) tips = [];
                    // if tips are plain strings, normalize
                    const normTips = normalizeTips(tips);

                    normalized[section] = { score: sscore, tips: normTips };
                }

                // overallScore
                const overall = Number(parsedFeedback.overallScore ?? parsedFeedback.total_score ?? parsedFeedback.overall_assessment?.total_score ?? 0);
                normalized.overallScore = Number.isFinite(overall) && !Number.isNaN(overall) && overall > 0 ? Math.round(overall) : Math.round((normalized.ATS.score + normalized.content.score + normalized.structure.score + normalized.toneAndStyle.score + normalized.skills.score) / 5);

                console.log('AI feedback normalized:', normalized);
                if (normalized.ATS && normalized.ATS.score === 0) console.warn('AI returned ATS score 0 - check AI output and job description provided', normalized);

                data.feedback = normalized;
            } catch (error) {
                console.error('Failed to parse feedback:', error, '\nRaw feedbackText:\n', feedbackText);
                throw new Error('Failed to parse feedback response. Please try again.');
            }

            await kv.set(`resume:${uuid}`, JSON.stringify(data));
            setStatusText('Analysis complete, redirecting...');
            console.log(data);
            navigate(`/resume/${uuid}`);
        } catch (error: unknown) {
            console.error('Analysis error:', error);
            setIsProcessing(false);
            setStatusText(`Error: ${error instanceof Error ? error.message : 'An unknown error occurred'}`);
        }
    };

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget.closest('form');
        if(!form) return;
        const formData = new FormData(form);

        const companyName = formData.get('company-name') as string;
        const jobTitle = formData.get('job-title') as string;
        const jobDescription = formData.get('job-description') as string;

        if(!selectedFile) return;

        handleAnalyze({ companyName, jobTitle, jobDescription, file: selectedFile });
    }

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar />

            <section className="main-section">
                <div className="page-heading py-16">
                    <h1>Smart feedback for your dream job</h1>
                    {isProcessing ? (
                        <>
                            <h2>{statusText}</h2>
                            <img src="/images/resume-scan.gif" className="w-full" />
                        </>
                    ) : (
                        <h2>Drop your resume for an ATS score and improvement tips</h2>
                    )}
                    {!isProcessing && (
                        <form id="upload-form" onSubmit={handleSubmit} className="flex flex-col gap-4 mt-8">
                            <div className="form-div">
                                <label htmlFor="company-name">Company Name</label>
                                <input type="text" name="company-name" placeholder="Company Name" id="company-name" />
                            </div>
                            <div className="form-div">
                                <label htmlFor="job-title">Job Title</label>
                                <input type="text" name="job-title" placeholder="Job Title" id="job-title" />
                            </div>
                            <div className="form-div">
                                <label htmlFor="job-description">Job Description</label>
                                <textarea rows={5} name="job-description" placeholder="Job Description" id="job-description" />
                            </div>

                            <div className="form-div">
                                <label htmlFor="uploader">Upload Resume</label>
                                <FileUploader onFileSelect={handleFileSelect} />
                            </div>

                            <button className="primary-button" type="submit">
                                Analyze Resume
                            </button>
                        </form>
                    )}
                </div>
            </section>
        </main>
    )
}
export default Upload
import {Link, useNavigate, useParams} from "react-router";
import {useEffect, useState, useCallback} from "react";
import {usePuterStore} from "~/lib/puter";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/Details";
import type { Feedback } from "~/types/feedback";

export const meta = () => ([
    { title: 'Resumind | Review ' },
    { name: 'description', content: 'Detailed overview of your resume' },
]);

const Resume = () => {
    const { auth, isLoading, fs, kv } = usePuterStore();
    const { id } = useParams<{ id: string }>();
    const [imageUrl, setImageUrl] = useState('');
    const [resumeUrl, setResumeUrl] = useState('');
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    // Don't auto-redirect unauthenticated users away from this page.
    // Instead, show a friendly prompt to sign in so they remain on the resume page
    // and can view feedback when available.
    useEffect(() => {
        if (!isLoading && !auth.isAuthenticated) {
            // do nothing: user can sign in using auth flow which will redirect back with next param
            console.info('User not authenticated - resume page will show sign-in prompt when needed');
        }
    }, [isLoading, auth.isAuthenticated]);

    const loadResume = useCallback(async () => {
        if (!id) {
            setError('Resume ID not found');
            return;
        }
        
        try {
            const resume = await kv.get(`resume:${id}`);
            if (!resume) {
                setError('Resume not found');
                return;
            }

            const data = JSON.parse(resume);

            const resumeBlob = await fs.read(data.resumePath);
            if(!resumeBlob) {
                setError('Resume file not found');
                return;
            }

            const pdfBlob = new Blob([resumeBlob], { type: 'application/pdf' });
            const newResumeUrl = URL.createObjectURL(pdfBlob);
            setResumeUrl(newResumeUrl);

            const imageBlob = await fs.read(data.imagePath);
            if(!imageBlob) {
                setError('Resume image not found');
                return;
            }
            const newImageUrl = URL.createObjectURL(imageBlob);
            setImageUrl(newImageUrl);

            if (data.feedback && typeof data.feedback === 'object') {
                const parsedFeedback: Feedback = {
                    overallScore: data.feedback.overallScore ?? 0,
                    ATS: {
                        score: data.feedback.ATS?.score ?? 0,
                        tips: data.feedback.ATS?.tips ?? []
                    },
                    toneAndStyle: {
                        score: data.feedback.toneAndStyle?.score ?? 0,
                        tips: data.feedback.toneAndStyle?.tips ?? []
                    },
                    content: {
                        score: data.feedback.content?.score ?? 0,
                        tips: data.feedback.content?.tips ?? []
                    },
                    structure: {
                        score: data.feedback.structure?.score ?? 0,
                        tips: data.feedback.structure?.tips ?? []
                    },
                    skills: {
                        score: data.feedback.skills?.score ?? 0,
                        tips: data.feedback.skills?.tips ?? []
                    }
                };
                setFeedback(parsedFeedback);
            } else {
                setError('Invalid feedback data');
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'An error occurred while loading the resume';
            setError(errorMessage);
            console.error('Error loading resume:', err);
        }
    }, [id, fs, kv]);

    useEffect(() => {
        void loadResume();

        return () => {
            // Cleanup function to revoke object URLs
            if (resumeUrl) URL.revokeObjectURL(resumeUrl);
            if (imageUrl) URL.revokeObjectURL(imageUrl);
        };
    }, [loadResume, resumeUrl, imageUrl]);

    return (
        <main className="!pt-0">
            <nav className="resume-nav">
                <Link to="/" className="back-button">
                    <img src="/icons/back.svg" alt="logo" className="w-2.5 h-2.5" />
                    <span className="text-gray-800 text-sm font-semibold">Back to Homepage</span>
                </Link>
            </nav>
            <div className="flex flex-row w-full max-lg:flex-col-reverse">
                <section className="feedback-section bg-[url('/images/bg-small.svg')] bg-cover h-[100vh] sticky top-0 items-center justify-center">
                    {imageUrl && resumeUrl && (
                        <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-wxl:h-fit w-fit">
                            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                                <img
                                    src={imageUrl}
                                    className="w-full h-full object-contain rounded-2xl"
                                    title="resume"
                                    alt="Resume preview"
                                />
                            </a>
                        </div>
                    )}
                </section>
                <section className="feedback-section">
                    <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
                    {!auth.isAuthenticated && (
                        <div className="p-4 mb-6 bg-yellow-50 rounded">
                            <p className="mb-2">You are not signed in. Sign in to view and save your detailed resume feedback.</p>
                            <a className="primary-button" href={`/auth?next=/resume/${id}`}>Sign in</a>
                        </div>
                    )}
                    {error ? (
                        <div className="text-red-500 mt-4 p-4 bg-red-50 rounded">
                            <p className="font-semibold">Error loading resume:</p>
                            <p>{error}</p>
                        </div>
                    ) : feedback ? (
                        <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
                            <Summary feedback={feedback} />
                            <ATS 
                                score={feedback.ATS?.score ?? 0} 
                                suggestions={feedback.ATS?.tips ?? []} 
                            />
                            <Details feedback={feedback} />
                        </div>
                    ) : (
                        <img src="/images/resume-scan-2.gif" className="w-full" alt="Loading..." />
                    )}
                </section>
            </div>
        </main>
    );
};

export default Resume;
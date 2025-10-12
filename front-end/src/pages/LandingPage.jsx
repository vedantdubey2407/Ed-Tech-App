import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Award, Users, ArrowRight } from 'lucide-react';

const LandingPage = ({ onNavigate }) => {

    const featureVariants = {
        hidden: { opacity: 0, y: 50 },
        visible: (i) => ({
            opacity: 1,
            y: 0,
            transition: {
                delay: i * 0.2,
                type: 'spring',
                stiffness: 100,
            },
        }),
    };

    const features = [
        { icon: <BookOpen />, title: "Interactive Courses", description: "Engage with dynamic video lectures, quizzes, and hands-on assignments." },
        { icon: <Award />, title: "Track Your Progress", description: "Earn badges and see your quiz history on your personal profile." },
        { icon: <Users />, title: "Expert Instructors", description: "Learn from the best in the industry with our curated course catalog." },
    ];

    return (
        <div className="bg-white text-slate-800">
            {/* --- Hero Section --- */}
            <header className="relative text-center py-24 sm:py-32 bg-gradient-to-br from-indigo-50 to-purple-100 overflow-hidden">
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                    className="relative z-10"
                >
                    <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight">
                        Unlock Your Potential. <br /> Start Learning Today.
                    </h1>
                    <p className="mt-6 max-w-2xl mx-auto text-lg text-slate-600">
                        Join thousands of learners on EduVerse to master new skills with expert-led courses, interactive quizzes, and personalized feedback.
                    </p>
                    <div className="mt-10 flex justify-center gap-4">
                        <button
                            onClick={() => onNavigate('signup')}
                            className="px-8 py-3 bg-indigo-600 text-white font-semibold rounded-full shadow-lg hover:bg-indigo-700 transition-transform hover:scale-105"
                        >
                            Get Started for Free
                        </button>
                        <button
                            onClick={() => onNavigate('dashboard')}
                            className="px-8 py-3 bg-white text-indigo-600 font-semibold rounded-full shadow-lg hover:bg-slate-50 transition-transform hover:scale-105"
                        >
                            Browse Courses
                        </button>
                    </div>
                </motion.div>
                {/* Decorative background shapes */}
                <div className="absolute top-0 left-0 w-64 h-64 bg-indigo-200 rounded-full opacity-50 -translate-x-16 -translate-y-16"></div>
                <div className="absolute bottom-0 right-0 w-64 h-64 bg-purple-200 rounded-full opacity-50 translate-x-16 translate-y-16"></div>
            </header>

            {/* --- Features Section --- */}
            <section className="py-20 sm:py-24">
                <div className="max-w-7xl mx-auto px-6 lg:px-8">
                    <h2 className="text-center text-3xl font-bold text-slate-900 mb-12">Why Choose EduVerse?</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                        {features.map((feature, i) => (
                            <motion.div
                                key={feature.title}
                                custom={i}
                                initial="hidden"
                                whileInView="visible"
                                viewport={{ once: true, amount: 0.5 }}
                                variants={featureVariants}
                                className="text-center p-8 bg-slate-50 rounded-2xl shadow-sm hover:shadow-xl transition-shadow"
                            >
                                <div className="inline-flex p-4 bg-indigo-100 text-indigo-600 rounded-full mb-4">
                                    {React.cloneElement(feature.icon, { className: "h-8 w-8" })}
                                </div>
                                <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
                                <p className="text-slate-600">{feature.description}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* --- Call to Action Section --- */}
            <section className="bg-indigo-600 py-20">
                <div className="max-w-4xl mx-auto text-center px-6">
                    <h2 className="text-3xl font-bold text-white">Ready to Start Your Learning Journey?</h2>
                    <p className="mt-4 text-indigo-200 text-lg">Create an account today and get instant access to our entire course library.</p>
                    <button
                        onClick={() => onNavigate('signup')}
                        className="mt-8 px-10 py-4 bg-white text-indigo-600 font-bold rounded-full shadow-lg text-lg hover:bg-slate-100 transition-transform hover:scale-105"
                    >
                        Sign Up Now <ArrowRight className="inline ml-2 h-5 w-5" />
                    </button>
                </div>
            </section>
        </div>
    );
};

export default LandingPage;

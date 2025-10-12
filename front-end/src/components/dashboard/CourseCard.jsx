import React, { useState, useEffect } from 'react';
import { BookOpen } from 'lucide-react';

const CourseCard = ({ course, onSelect, index }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), index * 100);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl overflow-hidden transform transition-all duration-500 cursor-pointer group ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
      }`}
    >
      <div className="bg-indigo-500 p-6 flex items-center justify-center rounded-t-xl shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
        <BookOpen className="h-50 w-50 text-white group-hover:rotate-6 transition-transform  " />
      </div>
      <div className="p-6 text-center bg-white rounded-b-xl">
        <h3 className="text-xl font-bold text-slate-800 mb-1">
          {course.title}
        </h3>
        <p className="text-slate-600 text-sm">{course.description}</p>
      </div>
    </div>
  );
};

export default CourseCard;

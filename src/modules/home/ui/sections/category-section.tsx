import Link from "next/link";
import { CATEGORY_OPTIONS } from "@/lib/job-category-gradients";
import { jobSearchHref } from "@/modules/job/config/job-list.config";

export default function Categories() {
  return (
    <section>
      <h2 className='text-2xl font-bold text-gray-900 mb-4'>
        Browse by category
      </h2>
      <ul className='grid grid-cols-2 md:grid-cols-5 gap-3'>
        {CATEGORY_OPTIONS.map((category) => (
          <li key={category.value}>
            <Link
              href={jobSearchHref({ category: category.value })}
              className='flex h-full flex-col items-center gap-2 rounded-xl bg-white p-4 text-center text-sm font-medium text-gray-800 shadow-sm hover:shadow-md transition-shadow'
            >
              <span aria-hidden className='text-3xl'>
                {category.icon}
              </span>
              {category.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

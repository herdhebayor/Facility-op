import React from 'react'
import Link from 'next/link'
import {SearchX} from 'lucide-react'
import {getSessionUser} from '@/lib/auth'

export default async function Notfound() {
  const user = await getSessionUser()
  return (
    <div className="flex flex-col items-center justify-center w-full h-[calc(100%-100px)] bg-white">
      <SearchX className='w-30 h-30 text-red-500' />
      <h1 className='text-[15vh] font-bold text-shadow-indigo-400 text-slate-900'>404</h1>
      <p className='text-slate-900 text-md'>The page you are looking for does not exist.</p>
      <Link href={user.role === 'admin' ? '/admin/dashboard': '/dashborad'} className='mt-4 p-3 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600  '>Go back to Home</Link>
    </div>
  )
}


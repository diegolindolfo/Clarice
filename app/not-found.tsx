import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center p-6">
      <p className="text-5xl font-mono font-medium text-gray-300 mb-4">404</p>
      <h1 className="text-lg font-medium text-gray-800 mb-2">Página não encontrada</h1>
      <p className="text-sm text-gray-500 mb-6">A página que você procura não existe ou foi movida.</p>
      <Link href="/dashboard" className="btn-primary text-sm font-medium px-5 py-2.5 rounded-xl transition-colors">
        Voltar ao início
      </Link>
    </div>
  )
}

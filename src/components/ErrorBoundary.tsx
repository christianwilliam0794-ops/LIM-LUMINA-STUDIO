import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'Terjadi kendala tak terduga saat memuat data.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        if (String(parsed.error).toLowerCase().includes('quota')) {
          message = 'Kuota harian database sedang penuh. Silakan coba kembali besok setelah kuota diperbarui.';
        } else if (String(parsed.error).toLowerCase().includes('permission')) {
          message = 'Akses ke data ini tidak diizinkan. Pastikan Anda masuk dengan akun yang benar.';
        } else {
          message = String(parsed.error);
        }
      }
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E3DCD2] p-8 text-center">
            <h1 className="font-serif text-3xl text-[#1C1917] mb-3">Tampilan perlu dimuat ulang</h1>
            <p className="text-sm text-[#6B645C] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

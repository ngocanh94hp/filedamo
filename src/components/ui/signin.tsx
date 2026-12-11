import { forwardRef } from 'react';
import { LogIn,LogOut } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
export const SignInButton=forwardRef<HTMLButtonElement,React.ComponentProps<typeof Button>>(function SignInButton(props,ref){
 const {isAuthenticated,signOut}=useAuth();
 return <Button {...props} ref={ref} onClick={async()=>{if(isAuthenticated)await signOut();else window.location.assign('/');}}>{isAuthenticated?<LogOut/>:<LogIn/>}{isAuthenticated?'Đăng xuất':'Đăng nhập'}</Button>;
});

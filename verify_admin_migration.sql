-- Allow Admins to create wars (Challenge)
CREATE POLICY "Admins can create wars"
ON public.clan_wars
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() IN (
    SELECT id FROM public.profiles WHERE role = 'admin'
  )
);

-- Allow Admins to update wars (Accept/Decline)
CREATE POLICY "Admins can update wars"
ON public.clan_wars
FOR UPDATE
TO authenticated
USING (
  auth.uid() IN (
    SELECT id FROM public.profiles WHERE role = 'admin'
  )
)
WITH CHECK (
  auth.uid() IN (
    SELECT id FROM public.profiles WHERE role = 'admin'
  )
);

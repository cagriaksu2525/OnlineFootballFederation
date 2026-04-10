-- Add DELETE policy for custom_leagues
-- Allow users to delete leagues they created
CREATE POLICY "Creators can delete their leagues" 
ON custom_leagues FOR DELETE 
USING (auth.uid() = created_by);

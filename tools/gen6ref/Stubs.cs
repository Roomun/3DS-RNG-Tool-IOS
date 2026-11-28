// Stand-ins for the original tool's UI-side pieces (string tables, embedded resources), so its engine compiles on its own.
using System;
using System.IO;
namespace Pk3DSRNGTool
{
    internal static class StringItem
    {
        public static int language => 0;
        public static string[] naturestr = new string[25];
        public static string[] hpstr = new string[18];
        public static readonly string[] helditemStr = { "50%", "5%", "1%", "---" };
        public static string[] speciestr = new string[1000];
        public static readonly string[] NONE_STR = { "None" };
        public static readonly string[] FacilityName = new string[100];
        public static readonly string[] TrainerName = new string[400];
    }
}
namespace Pk3DSRNGTool.Properties
{
    internal static class Resources
    {
        static string Dir => Environment.GetEnvironmentVariable("GEN6REF_DATA") ?? Path.Combine(AppContext.BaseDirectory, "../../../../../reference");
        public static byte[] personal_ao => File.ReadAllBytes(Path.Combine(Dir, "personal_ao"));
        public static byte[] personal_uu => File.ReadAllBytes(Path.Combine(Dir, "personal_uu"));
    }
}
